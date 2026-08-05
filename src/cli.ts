/**
 * `slop-detector` — score text from the command line.
 *
 *   slop-detector "In the realm of technology, this serves as a testament..."
 *   slop-detector --file post.txt
 *   cat post.txt | slop-detector
 *   slop-detector --json "..." | jq .score
 *
 * Exit code is 0 unless --fail-over is given, which makes the command fail when
 * the score crosses a threshold — enough to drop into a pre-commit hook or CI.
 */

import { readFileSync } from "node:fs";
import { detectAiText } from "./detector.js";
import type { DetectionResult, SignalHit } from "./types.js";
import { HANDLE_TOKEN, HASHTAG_TOKEN } from "./tokens.js";

const HELP = `slop-detector — score text on how AI-written it looks

Usage
  slop-detector [options] [text]
  cat file.txt | slop-detector [options]

Options
  -f, --file <path>    read the text from a file
  -j, --json           print the full result as JSON
  -q, --quiet          print just the score (0-100)
      --fail-over <n>  exit 1 if the score is n or higher
  -h, --help           show this help
  -v, --version        show the version

Examples
  slop-detector "Let's delve into this vibrant tapestry of ideas."
  slop-detector --file draft.md --fail-over 50
  cat draft.md | slop-detector --json | jq '.hits[].id'
`;

const VERSION = "0.1.0";

interface Options {
  file?: string;
  json: boolean;
  quiet: boolean;
  failOver?: number;
  text?: string;
}

function parseArgs(argv: string[]): Options | { help: string } {
  const opts: Options = { json: false, quiet: false };
  const rest: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h" || a === "--help") return { help: HELP };
    else if (a === "-v" || a === "--version") return { help: VERSION };
    else if (a === "-j" || a === "--json") opts.json = true;
    else if (a === "-q" || a === "--quiet") opts.quiet = true;
    else if (a === "-f" || a === "--file") opts.file = argv[++i];
    else if (a === "--fail-over") opts.failOver = Number(argv[++i]);
    else if (a.startsWith("-") && a.length > 1) return { help: `Unknown option: ${a}\n\n${HELP}` };
    else rest.push(a);
  }

  if (rest.length) opts.text = rest.join(" ");
  return opts;
}

function readStdin(): Promise<string> {
  return new Promise((resolve) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => (data += chunk));
    process.stdin.on("end", () => resolve(data));
    process.stdin.on("error", () => resolve(""));
  });
}

/* --- pretty printing --- */

const BOLD = "[1m";
const DIM = "[2m";
const RESET = "[0m";
const COLORS: Record<string, string> = {
  human: "[32m",
  unclear: "[33m",
  "likely-ai": "[38;5;208m",
  ai: "[31m",
};

/** Colors only when attached to a terminal, so pipes stay clean. */
const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (s: string, code: string) => (useColor ? `${code}${s}${RESET}` : s);

/**
 * Swap normalization placeholders back for something readable and collapse
 * runs of whitespace. Deliberately does NOT trim: the spaces on either side of
 * a match are what keep "serves as a testament to" from becoming "atestamentto".
 */
function readable(s: string): string {
  return s.split(HASHTAG_TOKEN).join("#…").split(HANDLE_TOKEN).join("@…").replace(/\s+/g, " ");
}

/** The sentence a match sits in, clipped, with the match wrapped for emphasis. */
function quote(text: string, hit: SignalHit): string | null {
  const m = hit.matches[0];
  if (!m) return null;

  let s = m.start;
  let e = m.end;
  while (s > 0 && !/[.!?]/.test(text[s - 1])) s--;
  while (e < text.length && !/[.!?]/.test(text[e])) e++;

  let pre = readable(text.slice(s, m.start));
  let post = readable(text.slice(m.end, e));
  if (pre.length > 60) pre = "…" + pre.slice(-60);
  if (post.length > 60) post = post.slice(0, 60) + "…";

  const matched = paint(readable(text.slice(m.start, m.end)).trim(), BOLD);
  // Trim only the outer edges, so the inner spacing around the match survives.
  return `${pre}${matched}${post}`.trim();
}

function render(r: DetectionResult): string {
  const color = COLORS[r.verdict] ?? "";
  const lines: string[] = [];
  lines.push(`${paint(`${r.score}/100`, color + BOLD)}  ${paint(r.verdict, color)}  ${paint(`(${r.wordCount} words)`, DIM)}`);

  if (r.hits.length === 0) {
    lines.push("");
    lines.push(paint("No AI writing tells found.", DIM));
    return lines.join("\n");
  }

  lines.push("");
  for (const hit of r.hits) {
    lines.push(`${paint(`+${String(hit.points).padStart(2)}`, color)}  ${hit.label}${hit.count > 1 ? paint(` ×${hit.count}`, DIM) : ""}`);
    const q = quote(r.normalizedText, hit);
    if (q) lines.push(`     ${paint(q, DIM)}`);
  }
  lines.push("");
  lines.push(paint("Heuristic estimate. Writing patterns, not proof of authorship.", DIM));
  return lines.join("\n");
}

/* --- main --- */

async function main(): Promise<number> {
  const parsed = parseArgs(process.argv.slice(2));
  if ("help" in parsed) {
    process.stdout.write(parsed.help + "\n");
    return 0;
  }

  let text = parsed.text ?? "";
  if (parsed.file) {
    try {
      text = readFileSync(parsed.file, "utf8");
    } catch {
      process.stderr.write(`slop-detector: cannot read ${parsed.file}\n`);
      return 2;
    }
  } else if (!text && !process.stdin.isTTY) {
    text = await readStdin();
  }

  if (!text.trim()) {
    process.stderr.write(`slop-detector: no input\n\n${HELP}`);
    return 2;
  }

  const result = detectAiText(text);

  if (parsed.json) process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  else if (parsed.quiet) process.stdout.write(`${result.score}\n`);
  else process.stdout.write(render(result) + "\n");

  if (parsed.failOver !== undefined && result.score >= parsed.failOver) return 1;
  return 0;
}

main().then(
  (code) => process.exit(code),
  (err) => {
    process.stderr.write(`slop-detector: ${err?.message ?? err}\n`);
    process.exit(2);
  }
);

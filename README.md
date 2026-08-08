# @slop-detector/slop-detector

Score text 0–100 on how much it reads like **slop** — promotional, essay-like,
machine-flavoured prose — and get back **the exact lines that scored**, not just
a number.

No dependencies. No network calls. No model. It is a few hundred regexes and a
scoring curve, which means it is fast, deterministic, auditable, and runs
anywhere JavaScript runs.

```bash
npm install @slop-detector/slop-detector
```

```ts
import { detectAiText } from "@slop-detector/slop-detector";

const r = detectAiText(
  "In the realm of technology, this groundbreaking platform serves as a testament to innovation."
);

r.score;   // 81
r.verdict; // "ai"
r.hits[0]; // { id: "phrase.tapestry_of", label: …, points: 18, matches: [{start, end}], why: … }
r.summary; // "Strong AI signals (81/100). Top signals: …"
```

## What it detects

The rules come from the [`not-ai` skill](https://github.com/bhaumikmistry/bhaumik-agent-skills/tree/main/skills/not-ai),
whose anti-pattern catalog derives from Wikipedia's *Signs of AI writing*. The
skill exists to **remove** these patterns; this library **counts** them.

| Category | Examples |
|---|---|
| `vocabulary` | delve, tapestry, pivotal, robust, nestled, interplay, garner (+ inflections) |
| `phrase` | "serves as", "in the heart of", "features a collection of", "a diverse array of" |
| `structure` | negative parallelism, rule of three, superficial `-ing` analysis, significance bloat, the challenges-and-future formula |
| `punctuation` | em dashes |
| `attribution` | "experts argue", "industry reports suggest" |
| `puffery` | "world-class", "revolutionary", "unparalleled" |
| `promo` | launch-post register: grandiose claims, announcement scaffolding, hashtag stacks |
| `cluster` | derived — several flagged words piling up in one passage |

Deliberately **not** covered, because they need document structure or
document-length statistics: title case in headings, mechanical boldface,
inline-header lists, outline rigidity, and elegant variation.

## What it does and does not do — measured

This is **not an AI detector.** It was tested against 3,500 AI-generated tweets
from seven models and 20,000 real human tweets. The results, in full, are in
[EVALUATION.md](EVALUATION.md):

| | Measured |
|---|---|
| False positives on 20,000 real human tweets | **0.04%** at `≥25`, **0%** at `≥50` |
| Recall on marketing / essay register | **~75%** |
| Recall on AI writing ordinary tweets | **0.2%** |

It reliably finds slop register and is close to incapable of falsely accusing a
human. It is **blind to AI that writes concisely or casually**, which is most AI
text on social media — 97% of a 500-tweet set from a current model scored zero.

The score answers *"does this read like slop?"*, not *"was this written by a
machine?"* Do not use it to accuse anyone of anything, and especially not
students or job applicants. Use it on your own drafts, where a high score means
"go edit this".

## CLI

```bash
npx @slop-detector/slop-detector "Let's delve into this vibrant tapestry of ideas."
```

```
33/100  unclear  (8 words)

+16  AI word: "tapestry"
     Let's delve into this vibrant tapestry of ideas.
+14  AI word: "delve"
     Let's delve into this vibrant tapestry of ideas.
```

```
  -f, --file <path>    read the text from a file
  -j, --json           print the full result as JSON
  -q, --quiet          print just the score
      --fail-over <n>  exit 1 if the score is n or higher
```

`--fail-over` makes it usable as a gate — a pre-commit hook or CI step that
fails when a README or release note drifts into slop:

```bash
slop-detector --file CHANGELOG.md --quiet --fail-over 50
```

One caveat learned the hard way: prose *about* these patterns contains these
patterns. This project's own CHANGELOG scores 73, almost entirely because it
lists "delve" and its inflections as examples. Don't gate documentation that
quotes the rules.

## API

### `detectAiText(text, options?): DetectionResult`

```ts
interface DetectionResult {
  score: number;          // 0-100
  verdict: "human" | "unclear" | "likely-ai" | "ai";
  hits: SignalHit[];      // signals that fired, strongest first
  wordCount: number;
  normalizedText: string; // what was matched against; hit offsets index into this
  summary: string;
}

interface SignalHit {
  id: string;             // "vocab.delve"
  label: string;
  category: SignalCategory;
  why: string;            // why this is a tell, for showing a user
  count: number;
  examples: string[];
  matches: MatchRange[];  // [{ start, end }] into normalizedText
  points: number;
}
```

`matches` is what makes the result explainable: slice `normalizedText` around a
range to quote the offending line and highlight the span.

### `DetectorOptions`

| Option | Default | Effect |
|---|---|---|
| `minReliableWords` | `12` | Texts shorter than this get a confidence discount |
| `thresholds` | `{unclear: 25, likelyAi: 50, ai: 75}` | Score → verdict cutoffs |
| `decay` | `{vocabulary: 0.75, promo: 0.55}` | Per-category diminishing returns |

```ts
// Strictly AI-prose tells, ignoring marketing register:
detectAiText(text, { decay: { promo: 0 } });
```

### Also exported

`normalize(text)`, `SIGNALS` (the full rule set — inspect, filter, or extend it),
`HANDLE_TOKEN` / `HASHTAG_TOKEN`, and all types.

## How the score works

1. **Normalize** — strip URLs, straighten curly quotes (`’` → `'`, or every
   rule containing an apostrophe silently misses), replace handles and hashtags
   with placeholders so a link can't trip a word rule while a hashtag *stack*
   stays countable.
2. **Claim spans** — signals compete. The heaviest claims the text it matched
   and weaker overlapping signals are dropped, so "a vibrant tapestry of" is
   billed once, not three times. Ties go to the more specific rule.
3. **Diminishing returns** — repeats of one tell, then per-category `decay`
   across distinct tells.
4. **Cluster bonus** — the catalog's own rule: *"One alone is forgivable. Three
   in a paragraph is a tell."* Three or more distinct flagged words add a
   `vocab.cluster` signal.
5. **Saturate** — `100 · (1 − e^−raw/33)`, so one strong tell can't max the
   meter but stacked evidence climbs.
6. **Short-text penalty** — two tells in a six-word sentence is thin evidence.

## Extending it

Every rule is a regex plus a weight. Add one to the `SIGNALS` array in
`patterns.ts` and nothing else changes:

```ts
sig("vocab.leverage", 'AI word: "leverage"', "vocabulary", /\bleverage\b/gi, 7, "why it's a tell")
```

Retuning weights? Run `npm test` — `test/corpus.test.ts` holds a labeled corpus
of human and AI text plus one case per section of the rubric, so a tuning pass
that quietly breaks coverage fails loudly.

## License

MIT © Bhaumik Mistry

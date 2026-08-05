// Builds the library in the three shapes consumers actually need:
//   dist/index.mjs  ESM  (bundlers, modern Node)
//   dist/index.cjs  CJS  (require())
//   dist/cli.mjs    the `slop-detector` executable
// Type declarations come from `tsc -p tsconfig.build.json` (see package.json).

import * as esbuild from "esbuild";
import { rm } from "node:fs/promises";

await rm("dist", { recursive: true, force: true });

const shared = {
  bundle: true,
  platform: "neutral",
  target: ["es2021", "node18"],
  sourcemap: true,
  logLevel: "info",
};

await Promise.all([
  esbuild.build({
    ...shared,
    entryPoints: ["src/index.ts"],
    outfile: "dist/index.mjs",
    format: "esm",
  }),
  esbuild.build({
    ...shared,
    entryPoints: ["src/index.ts"],
    outfile: "dist/index.cjs",
    format: "cjs",
  }),
  esbuild.build({
    ...shared,
    entryPoints: ["src/cli.ts"],
    outfile: "dist/cli.mjs",
    format: "esm",
    platform: "node", // the CLI reads stdin and process.argv
    banner: { js: "#!/usr/bin/env node" },
  }),
]);

console.log("build complete → dist/");

# Changelog

All notable changes to this package. Follows [Keep a Changelog](https://keepachangelog.com/)
and [Semantic Versioning](https://semver.org/).

## [0.2.0] — 2026-08-08

Documentation only. No API or scoring changes — a `0.1.0` caller can upgrade
without touching anything.

### Changed

- **Reframed: this is a slop detector, not an AI detector.** The previous README
  described the package as scoring "how AI-written text looks", which the
  measurements do not support. It now describes what it does — flagging
  promotional, essay-like, machine-flavoured register — and says plainly what it
  misses.

### Added

- [`EVALUATION.md`](EVALUATION.md) — measured performance against four corpora
  (20,000 real human tweets, 3,500 AI-generated tweets from seven models):
  **0.04%** false positives at `>=25` and **0%** at `>=50`, roughly **75%**
  recall on marketing register, but only **0.2%** on a current model writing
  ordinary tweets, where 97% scored zero.
- The structural alternative that was tried and rejected (AUC 0.870 vs 0.552,
  but it cannot show its work and penalises careful writers), and two
  measurement traps found in a public dataset — both of which produce
  flatteringly high accuracy figures.

## [0.1.0] — 2026-08-04

First release. Extracted from the Slop Detector browser extension, where the
scoring engine was developed and tuned.

### Added

- `detectAiText(text, options?)` returning a 0–100 score, a verdict, and the
  signals that fired with character ranges into the normalized text.
- Rule coverage for every section of the `not-ai` anti-pattern catalog a single
  passage can express: vocabulary kill list, promotional and travel-guide
  register, Grok-specific overuse, significance bloat, copulative avoidance,
  negative parallelisms, rule of three, superficial `-ing` analysis, vague
  attribution, the challenges-and-future formula, collaborative leakage,
  didactic disclaimers, and em dashes.
- The catalog's clustering rule — three or more distinct flagged words add a
  `vocab.cluster` signal on top of the individual words.
- Span claiming, so overlapping rules are billed once rather than compounding.
- Per-category `decay`, keeping a pile of merely-fancy words from reading as
  confidently machine-written.
- Morphological expansion, so `delve` also matches *delves / delved / delving*.
- Typographic normalization: curly apostrophes and quotes are straightened
  before matching.
- `slop-detector` CLI with `--file`, `--json`, `--quiet`, and `--fail-over`.
- Dual ESM/CJS builds with TypeScript declarations.

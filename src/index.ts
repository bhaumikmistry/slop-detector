/**
 * Public entry point for the AI-slop detector library.
 *
 * Usage:
 *   import { detectAiText } from "./detector.js";
 *   const result = detectAiText("This tapestry of innovation serves as a testament...");
 *   console.log(result.score, result.verdict, result.hits);
 */

export { detectAiText, normalize } from "./detector.js";
export { SIGNALS } from "./patterns.js";
export { HANDLE_TOKEN, HASHTAG_TOKEN } from "./tokens.js";
export type {
  DetectionResult,
  DetectorOptions,
  MatchRange,
  SignalCategory,
  SignalDefinition,
  SignalHit,
  Verdict,
} from "./types.js";

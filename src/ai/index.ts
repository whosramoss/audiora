import type { Audiora } from "../Audiora";
import { attachMultimodal } from "./attach";
import type { AudioraProviders } from "./types";

export function withMultimodal(audiora: Audiora, options?: { providers?: AudioraProviders }) {
  return attachMultimodal(audiora, options);
}
export type {
  AnalysisTask,
  AnalyzeInput,
  AnalyzeResult,
  AudioIntelligence,
  AudioraProviders,
  ColorAnalysis,
  Multimodal,
  SemanticAudio,
  ShortcutOptions,
  Soundscape,
  VisionProviderName,
} from "./types";

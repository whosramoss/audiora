import type { Audiora } from "../Audiora";
import { attachMultimodal } from "./attach";
import { registerProvider } from "./registry";
import type { AudioraProviders } from "./types";

export function withMultimodal(audiora: Audiora, options?: { providers?: AudioraProviders }) {
  return attachMultimodal(audiora, options);
}

export { registerProvider };
export type {
  AnalysisTask,
  AnalyzeInput,
  AnalyzeResult,
  AudioIntelligence,
  AudioraProviders,
  ColorAnalysis,
  EmbeddingsAdapter,
  Multimodal,
  ProviderKind,
  SemanticAudio,
  ShortcutOptions,
  Soundscape,
  SpeechAdapter,
  SpeechOutput,
  VisionAdapter,
  VisionProviderName,
} from "./types";

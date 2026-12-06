import type { ImageSource } from "../core/image";
import type { PresetData } from "../core/types";

export type VisionProviderName = "gemini" | "openai" | "anthropic" | "ollama";

export type AudioraProviders = {
  vision?: VisionProviderName;
  audio?: "browser";
  embeddings?: "local" | VisionProviderName;
  speech?: "browser" | VisionProviderName;
};

export type AnalysisTask =
  | "description"
  | "color-analysis"
  | "sound-mapping"
  | "text-mapping"
  | "audio-intelligence"
  | "soundscape"
  | "semantic"
  | "narration";

export type AudioIntelligence = {
  duration: number;
  sampleRate: number;
  channels: number;
  peak: number;
  rms: number;
  zeroCrossingRate: number;
  spectralCentroid: number;
  label: "dark" | "warm" | "bright" | "dense" | "sparse";
  summary: string;
};

export type ColorAnalysis = {
  width: number;
  height: number;
  blockCount: number;
  average: { h: number; s: number; l: number };
  palette: Array<{ h: number; s: number; l: number; weight: number }>;
};

export type Soundscape = {
  source: "image" | "text" | "prompt";
  label: string;
  patch: PresetData;
};

export type AnalyzeInput = {
  image?: ImageSource;
  text?: string;
  prompt?: string;
  buffer?: AudioBuffer;
  tasks: AnalysisTask[];
  onText?: (chunk: string) => void;
};

export type ShortcutOptions = {
  prompt?: string;
  onText?: (chunk: string) => void;
};

export type SemanticAudio = {
  tags: string[];
  mood: string;
  embedding?: number[];
};

export type AnalyzeResult = {
  description?: string;
  color?: ColorAnalysis;
  soundscape?: Soundscape;
  audio?: AudioIntelligence;
  semantic?: SemanticAudio;
  narration?: string;
  soundscapes?: Soundscape[];
};

export interface Multimodal {
  analyze(input: AnalyzeInput): Promise<AnalyzeResult>;
  playSoundscape(soundscape: Soundscape): Promise<void>;
  speak(text?: string): void;
  describe(image: ImageSource, options?: ShortcutOptions): Promise<AnalyzeResult>;
  soundify(image: ImageSource, options?: ShortcutOptions): Promise<AnalyzeResult>;
  interpret(image: ImageSource, options?: ShortcutOptions): Promise<AnalyzeResult>;
  narrate(image: ImageSource, options?: ShortcutOptions): Promise<AnalyzeResult>;
  explore(image: ImageSource): Promise<AnalyzeResult>;
}

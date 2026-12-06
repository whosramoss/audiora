import type { AudioraProviders, VisionProviderName } from "../Audiora";
import type { ImageSource } from "../core/image";
import type { PresetData } from "../core/types";

export type { AudioraProviders, VisionProviderName };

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

export type ProviderKind = "vision" | "embeddings" | "speech";

export type SpeechOutput = { text: string } | { audio: ArrayBuffer; mimeType: string; text?: string };

export interface VisionAdapter {
  kind: "vision";
  name: string;
  describe(input: {
    image: ImageSource;
    prompt?: string;
    onText?: (chunk: string) => void;
    browserAccess?: boolean;
  }): Promise<string>;
}

export interface EmbeddingsAdapter {
  kind: "embeddings";
  name: string;
  embed(input: { text: string; browserAccess?: boolean }): Promise<number[]>;
}

export interface SpeechAdapter {
  kind: "speech";
  name: string;
  narrate(input: {
    image?: ImageSource;
    text?: string;
    onText?: (chunk: string) => void;
    browserAccess?: boolean;
  }): Promise<SpeechOutput>;
}

export type AnalyzeResult = {
  description?: string;
  color?: ColorAnalysis;
  soundscape?: Soundscape;
  audio?: AudioIntelligence;
  semantic?: SemanticAudio;
  narration?: string | SpeechOutput;
  soundscapes?: Soundscape[];
};

export interface Multimodal {
  analyze(input: AnalyzeInput): Promise<AnalyzeResult>;
  playSoundscape(soundscape: Soundscape): Promise<void>;
  speak(value?: string | SpeechOutput): void | Promise<void>;
  describe(image: ImageSource, options?: ShortcutOptions): Promise<AnalyzeResult>;
  soundify(image: ImageSource, options?: ShortcutOptions): Promise<AnalyzeResult>;
  interpret(image: ImageSource, options?: ShortcutOptions): Promise<AnalyzeResult>;
  narrate(image: ImageSource, options?: ShortcutOptions): Promise<AnalyzeResult>;
  explore(image: ImageSource): Promise<AnalyzeResult>;
}

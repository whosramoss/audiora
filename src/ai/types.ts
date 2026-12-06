import type { ImageSource } from "../core/image";

export type VisionProviderName = "gemini" | "openai" | "anthropic" | "ollama";

export type AudioraProviders = {
  vision?: VisionProviderName;
  audio?: "browser";
  embeddings?: "local" | VisionProviderName;
  speech?: "browser" | VisionProviderName;
};

export type AnalysisTask = "description";

export type AnalyzeInput = {
  image?: ImageSource;
  text?: string;
  prompt?: string;
  buffer?: AudioBuffer;
  tasks: AnalysisTask[];
  onText?: (chunk: string) => void;
};

export type AnalyzeResult = {
  description?: string;
};

export interface Multimodal {
  analyze(input: AnalyzeInput): Promise<AnalyzeResult>;
}

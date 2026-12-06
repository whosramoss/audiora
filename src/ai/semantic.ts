import { clamp } from "../core/utils";
import { requestEmbedding } from "./embeddings";
import { visionCredentials } from "./env";
import type { AnalyzeResult, AudioraProviders, SemanticAudio } from "./types";

const HUE_NAMES = ["red", "orange", "yellow", "green", "cyan", "blue", "violet", "magenta"] as const;
const NEUTRAL_SATURATION = 0.08;
const DARK_LIGHTNESS = 35;
const BRIGHT_LIGHTNESS = 70;
const WARM_HUES = new Set<string>(["red", "orange", "yellow"]);

export async function buildSemantic(result: AnalyzeResult, providers?: AudioraProviders): Promise<SemanticAudio> {
  const tags = tagsFrom(result);
  const mood = moodFrom(result);
  const local = featureEmbedding(result);
  return { tags, mood, embedding: await resolveEmbedding(local, mood, tags, providers) };
}

function tagsFrom(result: AnalyzeResult): string[] {
  const tags: string[] = [];
  const color = result.color;
  if (color) {
    if (color.average.s < NEUTRAL_SATURATION) tags.push("neutral");
    else tags.push(hueName(color.average.h));
    if (color.average.l < DARK_LIGHTNESS) tags.push("dark");
    else if (color.average.l >= BRIGHT_LIGHTNESS) tags.push("bright");
  }
  if (result.audio && !tags.includes(result.audio.label)) tags.push(result.audio.label);
  return tags;
}

function moodFrom(result: AnalyzeResult): string {
  if (result.audio) return result.audio.label;
  const color = result.color;
  if (!color) return "neutral";
  if (color.average.l < DARK_LIGHTNESS) return "dark";
  if (color.average.l >= BRIGHT_LIGHTNESS) return "bright";
  if (color.average.s < NEUTRAL_SATURATION) return "sparse";
  if (WARM_HUES.has(hueName(color.average.h))) return "warm";
  return "dense";
}

function featureEmbedding(result: AnalyzeResult): number[] {
  const color = result.color;
  const audio = result.audio;
  const nyquist = audio && audio.sampleRate > 0 ? audio.sampleRate / 2 : 0;
  return normalize([
    color ? clamp(color.average.h / 360, 0, 1) : 0,
    color ? clamp(color.average.s, 0, 1) : 0,
    color ? clamp(color.average.l / 100, 0, 1) : 0,
    audio ? clamp(audio.rms, 0, 1) : 0,
    audio && nyquist > 0 ? clamp(audio.spectralCentroid / nyquist, 0, 1) : 0,
    unitLabel(result.soundscape?.label),
  ]);
}

async function resolveEmbedding(
  local: number[],
  mood: string,
  tags: string[],
  providers: AudioraProviders | undefined,
): Promise<number[]> {
  const choice = providers?.embeddings;
  if (!choice || choice === "local") return local;
  const credential = visionCredentials(choice);
  if (!credential) return local;
  return requestEmbedding({
    provider: choice,
    credential,
    text: `mood: ${mood}\ntags: ${tags.join(", ")}`,
  });
}

function hueName(hue: number): string {
  const index = Math.floor((((hue % 360) + 360) % 360) / 45) % HUE_NAMES.length;
  return HUE_NAMES[index];
}

function unitLabel(label: string | undefined): number {
  if (!label) return 0;
  let hash = 2166136261;
  for (let i = 0; i < label.length; i++) {
    hash ^= label.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967295;
}

function normalize(values: number[]): number[] {
  let sum = 0;
  for (const value of values) sum += value * value;
  const norm = Math.sqrt(sum);
  if (norm === 0) return values.map(() => 0);
  return values.map((value) => value / norm);
}

import type { Audiora } from "../Audiora";
import type { PresetData } from "../core/types";
import { analyzeColor } from "./color";
import { visionCredentials } from "./env";
import { assertTextVision } from "./registry";
import { sanitizePatch } from "./sanitize";
import { mapImageSound } from "./sound-map";
import { mapTextLexicon, parseModelPatch, presetFromCapture } from "./text-map";
import { requestTextPatch } from "./text-provider";
import type { AnalyzeInput, AudioraProviders, Soundscape } from "./types";

export async function buildSoundscape(
  audiora: Audiora,
  input: AnalyzeInput,
  providers?: AudioraProviders,
): Promise<Soundscape> {
  const prompt = input.prompt?.trim() ?? "";
  const text = input.text?.trim() ?? "";
  const guide = prompt || text;
  const kind: "prompt" | "text" = prompt ? "prompt" : "text";
  if (!input.image && !guide) throw new Error("soundscape requires an image, text, or prompt.");

  const current = presetFromCapture(audiora.captureParams());
  if (!input.image) return guideSoundscape(guide, kind, current, providers, input.onText);

  const sample = audiora.readLoadedImage();
  if (!sample || sample.blockCount === 0) throw new Error("Image loaded but the grid is empty.");

  const image = mapImageSound(analyzeColor(sample));
  let patch = merge(current, sanitizePatch(image.patch, current));
  if (guide) patch = merge(patch, await guideFields(guide, patch, providers, input.onText));
  return { source: "image", label: image.label, patch };
}

async function guideSoundscape(
  guide: string,
  kind: "prompt" | "text",
  current: PresetData,
  providers: AudioraProviders | undefined,
  onText: AnalyzeInput["onText"],
): Promise<Soundscape> {
  const provider = providers?.vision;
  if (provider) assertTextVision(provider);
  const credential = provider ? visionCredentials(provider) : undefined;
  if (!provider || !credential) {
    const mapped = mapTextLexicon(guide, current);
    return {
      source: kind,
      label: mapped.label,
      patch: merge(current, sanitizePatch(mapped.patch, current)),
    };
  }

  const fields = await providerFields(guide, current, provider, credential, onText, providers?.browserAccess);
  return { source: kind, label: kind, patch: merge(current, fields) };
}

async function guideFields(
  guide: string,
  baseline: PresetData,
  providers: AudioraProviders | undefined,
  onText: AnalyzeInput["onText"],
): Promise<Partial<PresetData>> {
  const provider = providers?.vision;
  if (provider) assertTextVision(provider);
  const credential = provider ? visionCredentials(provider) : undefined;
  if (!provider || !credential) return lexiconFields(guide, baseline);
  return providerFields(guide, baseline, provider, credential, onText, providers?.browserAccess);
}

async function providerFields(
  guide: string,
  baseline: PresetData,
  provider: string,
  credential: string,
  onText: AnalyzeInput["onText"],
  browserAccess: boolean | undefined,
): Promise<Partial<PresetData>> {
  const raw = await requestTextPatch({
    provider,
    credential,
    text: guide,
    onText,
    purpose: "soundscape",
    browserAccess,
  });
  return sanitizePatch(parseModelPatch(raw), baseline);
}

function lexiconFields(text: string, baseline: PresetData): Partial<PresetData> {
  const mapped = mapTextLexicon(text, baseline);
  if (mapped.label === "current") return {};
  return sanitizePatch({ bpm: mapped.patch.bpm, reverb_mix: mapped.patch.reverb_mix }, baseline);
}

function merge(current: PresetData, patch: Partial<PresetData>): PresetData {
  return { ...current, ...patch };
}

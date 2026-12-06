import type { Audiora } from "../Audiora";
import { measureAudio } from "./audio-features";
import { analyzeColor } from "./color";
import { encodeImageSource } from "./encode-image";
import { visionCredentials } from "./env";
import { averageColor, measuredDescription } from "./measure";
import { buildSemantic } from "./semantic";
import { narrateImage, speakText } from "./speech";
import { sanitizePatch } from "./sanitize";
import { mapImageSound } from "./sound-map";
import { bindShortcuts } from "./shortcuts";
import { buildSoundscape } from "./soundscape";
import { mapTextLexicon, parseModelPatch, presetFromCapture } from "./text-map";
import { requestProviderText, requestTextPatch } from "./text-provider";
import type {
  AnalysisTask,
  AnalyzeInput,
  AnalyzeResult,
  AudioIntelligence,
  AudioraProviders,
  Multimodal,
  Soundscape,
} from "./types";
import { requestVisionDescription } from "./vision";

const TASKS = new Set<AnalysisTask>([
  "description",
  "color-analysis",
  "sound-mapping",
  "text-mapping",
  "audio-intelligence",
  "soundscape",
  "semantic",
  "narration",
]);
const IMAGE_TASKS = new Set<AnalysisTask>(["description", "color-analysis", "sound-mapping"]);

export function withMultimodal(
  audiora: Audiora,
  options?: { providers?: AudioraProviders },
): Audiora & Multimodal {
  const providers = options?.providers;

  async function analyze(input: AnalyzeInput): Promise<AnalyzeResult> {
    if (!input.tasks?.length) throw new Error("analyze requires at least one task.");
    for (const task of input.tasks) {
      if (!TASKS.has(task)) throw new Error(`Unknown analysis task "${task}".`);
    }

    const wantsSoundscape = input.tasks.includes("soundscape");
    const wantsImage = input.tasks.some((task) => IMAGE_TASKS.has(task)) || (wantsSoundscape && !!input.image);
    const wantsText = input.tasks.includes("text-mapping");
    if (wantsText && !input.text?.trim()) throw new Error("text-mapping requires text.");
    if (wantsSoundscape && !input.image && !input.prompt?.trim() && !input.text?.trim()) {
      throw new Error("soundscape requires an image, text, or prompt.");
    }

    const result: AnalyzeResult = {};
    if (wantsImage) {
      if (!input.image) throw new Error(`${input.tasks.find((task) => IMAGE_TASKS.has(task))} requires an image.`);
      await audiora.loadImage(input.image);
      const sample = audiora.readLoadedImage();
      if (!sample || sample.blockCount === 0) {
        throw new Error("Image loaded but the grid is empty.");
      }
      const wantsColor = input.tasks.includes("color-analysis");
      const wantsSound = input.tasks.includes("sound-mapping");
      if (wantsColor || wantsSound) {
        const color = analyzeColor(sample);
        if (wantsColor) result.color = color;
        if (wantsSound) result.soundscape = mapImageSound(color);
      }
      if (input.tasks.includes("description")) {
        result.description = await describe(input, sample);
      }
    }
    if (wantsText) result.soundscape = await mapText(input);
    if (wantsSoundscape) result.soundscape = await buildSoundscape(audiora, input, providers);
    if (input.tasks.includes("audio-intelligence")) result.audio = await measureTask(input);
    if (input.tasks.includes("semantic")) result.semantic = await buildSemantic(result, providers);
    if (input.tasks.includes("narration")) {
      const narration = await narrateImage(input, providers);
      if (narration !== undefined) result.narration = narration;
    }
    return result;
  }

  async function measureTask(input: AnalyzeInput): Promise<AudioIntelligence> {
    const buffer = input.buffer ?? (await audiora.toAudioBuffer());
    const measured = measureAudio(buffer);
    const credential = providers?.vision ? visionCredentials(providers.vision) : undefined;
    if (!providers?.vision || !credential) {
      input.onText?.(measured.summary);
      return measured;
    }

    const summary = await requestProviderText({
      provider: providers.vision,
      credential,
      purpose: "audio-intelligence",
      onText: input.onText,
      prompt: `Rewrite this measurement as one short prose sentence. Keep every number unchanged.\n${measured.summary}`,
    });
    return { ...measured, summary: summary.trim() };
  }

  async function mapText(input: AnalyzeInput): Promise<Soundscape> {
    const current = presetFromCapture(audiora.captureParams());
    const text = input.text?.trim() ?? "";
    const credential = providers?.vision ? visionCredentials(providers.vision) : undefined;
    if (!providers?.vision || !credential) return mapTextLexicon(text, current);

    const raw = await requestTextPatch({
      provider: providers.vision,
      credential,
      text,
      onText: input.onText,
    });
    const patch = { ...current, ...sanitizePatch(parseModelPatch(raw), current) };
    return { source: "text", label: "text", patch };
  }

  async function describe(
    input: AnalyzeInput,
    sample: NonNullable<ReturnType<Audiora["readLoadedImage"]>>,
  ): Promise<string> {
    const credential = providers?.vision ? visionCredentials(providers.vision) : undefined;
    if (!providers?.vision || !credential) {
      const description = measuredDescription(sample, averageColor(sample.pixels));
      input.onText?.(description);
      return description;
    }

    const image = await encodeImageSource(input.image!);
    return requestVisionDescription({
      provider: providers.vision,
      credential,
      image,
      prompt: input.prompt,
      onText: input.onText,
    });
  }

  function speak(text?: string): void {
    speakText(text, providers?.speech);
  }

  async function playSoundscape(soundscape: Soundscape): Promise<void> {
    if (!isSoundscape(soundscape)) {
      throw new Error("playSoundscape requires a soundscape with source, label, and patch.");
    }
    audiora.applyParams(soundscape.patch, { tween: false });
    if (!audiora.playing) await audiora.play();
  }

  return Object.assign(audiora, { analyze, playSoundscape, speak, ...bindShortcuts(audiora, analyze) });
}

function isSoundscape(value: Soundscape): boolean {
  return (
    !!value &&
    (value.source === "image" || value.source === "text" || value.source === "prompt") &&
    typeof value.label === "string" &&
    !!value.patch &&
    typeof value.patch === "object"
  );
}

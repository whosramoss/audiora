import type { Audiora } from "../Audiora";
import { analyzeColor } from "./color";
import { encodeImageSource } from "./encode-image";
import { visionCredentials } from "./env";
import { averageColor, measuredDescription } from "./measure";
import { mapImageSound } from "./sound-map";
import type {
  AnalysisTask,
  AnalyzeInput,
  AnalyzeResult,
  AudioraProviders,
  Multimodal,
  Soundscape,
} from "./types";
import { requestVisionDescription } from "./vision";

const TASKS = new Set<AnalysisTask>(["description", "color-analysis", "sound-mapping"]);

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
    if (!input.image) throw new Error(`${input.tasks[0]} requires an image.`);

    await audiora.loadImage(input.image);
    const sample = audiora.readLoadedImage();
    if (!sample || sample.blockCount === 0) {
      throw new Error("Image loaded but the grid is empty.");
    }

    const result: AnalyzeResult = {};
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
    return result;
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

  async function playSoundscape(soundscape: Soundscape): Promise<void> {
    if (!isSoundscape(soundscape)) {
      throw new Error("playSoundscape requires a soundscape with source, label, and patch.");
    }
    audiora.applyParams(soundscape.patch, { tween: false });
    if (!audiora.playing) await audiora.play();
  }

  return Object.assign(audiora, { analyze, playSoundscape });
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

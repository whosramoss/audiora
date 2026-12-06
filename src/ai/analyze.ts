import type { Audiora } from "../Audiora";
import { encodeImageSource } from "./encode-image";
import { visionCredentials } from "./env";
import { averageColor, measuredDescription } from "./measure";
import type { AnalyzeInput, AnalyzeResult, AudioraProviders, Multimodal } from "./types";
import { requestVisionDescription } from "./vision";

export function withMultimodal(
  audiora: Audiora,
  options?: { providers?: AudioraProviders },
): Audiora & Multimodal {
  const providers = options?.providers;

  async function analyze(input: AnalyzeInput): Promise<AnalyzeResult> {
    if (!input.tasks?.length) throw new Error("analyze requires at least one task.");
    for (const task of input.tasks) {
      if (task !== "description") throw new Error(`Unknown analysis task "${task}".`);
    }
    if (!input.image) throw new Error("description requires an image.");

    await audiora.loadImage(input.image);
    const sample = audiora.readLoadedImage();
    if (!sample || sample.blockCount === 0) {
      throw new Error("Image loaded but the grid is empty.");
    }

    const credential = providers?.vision ? visionCredentials(providers.vision) : undefined;
    if (!providers?.vision || !credential) {
      const description = measuredDescription(sample, averageColor(sample.pixels));
      input.onText?.(description);
      return { description };
    }

    const image = await encodeImageSource(input.image);
    const description = await requestVisionDescription({
      provider: providers.vision,
      credential,
      image,
      prompt: input.prompt,
      onText: input.onText,
    });
    return { description };
  }

  return Object.assign(audiora, { analyze });
}

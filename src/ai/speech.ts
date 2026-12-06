import { encodeImageSource } from "./encode-image";
import { visionCredentials } from "./env";
import { requestVisionDescription } from "./vision";
import type { AnalyzeInput, AudioraProviders } from "./types";

const NARRATION_INSTRUCTION = "Narrate this image in a few spoken sentences.";

export async function narrateImage(
  input: AnalyzeInput,
  providers?: AudioraProviders,
): Promise<string | undefined> {
  const provider = providers?.vision;
  const credential = provider ? visionCredentials(provider) : undefined;
  if (!provider || !credential) return undefined;
  if (!input.image) throw new Error("narration requires an image.");

  const image = await encodeImageSource(input.image);
  return requestVisionDescription({
    provider,
    credential,
    image,
    prompt: input.prompt,
    instruction: NARRATION_INSTRUCTION,
    onText: input.onText,
    purpose: "narration",
  });
}

export function speakText(text: string | undefined, speech: AudioraProviders["speech"]): void {
  if (speech && speech !== "browser") {
    throw new Error("speech provider playback is not available.");
  }
  const line = text?.trim();
  if (!line) return;

  const synth = globalThis.speechSynthesis;
  if (!synth || typeof SpeechSynthesisUtterance === "undefined") {
    throw new Error("speechSynthesis is not available.");
  }
  synth.speak(new SpeechSynthesisUtterance(line));
}

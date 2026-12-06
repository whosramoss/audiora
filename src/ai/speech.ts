import { encodeImageSource } from "./encode-image";
import { assertBrowserAccess, visionCredentials } from "./env";
import { narrationValue, resolveSpeech, resolveVision } from "./registry";
import type { AnalyzeInput, AudioraProviders, SpeechOutput, VisionProviderName } from "./types";
import { requestVisionDescription } from "./vision";

const NARRATION_INSTRUCTION = "Narrate this image in a few spoken sentences.";

export async function narrateImage(
  input: AnalyzeInput,
  providers?: AudioraProviders,
): Promise<string | SpeechOutput | undefined> {
  const speech = providers?.speech;
  if (speech && speech !== "browser") {
    if (!input.image && !input.text?.trim()) throw new Error("narration requires an image.");
    const output = await resolveSpeech(speech).narrate({
      image: input.image,
      text: input.text,
      onText: input.onText,
      browserAccess: providers?.browserAccess,
    });
    return narrationValue(output);
  }

  const provider = providers?.vision;
  if (!provider) return undefined;
  const adapter = resolveVision(provider);
  if (!adapter || !input.image) {
    if (!input.image && adapter) throw new Error("narration requires an image.");
    return undefined;
  }
  if (isBuiltin(provider)) {
    const credential = visionCredentials(provider);
    if (!credential) return undefined;
    assertBrowserAccess(providers?.browserAccess);
    const image = await encodeImageSource(input.image);
    return requestVisionDescription({
      provider,
      credential,
      image,
      prompt: input.prompt,
      instruction: NARRATION_INSTRUCTION,
      onText: input.onText,
      purpose: "narration",
      browserAccess: providers?.browserAccess,
    });
  }
  return adapter.describe({
    image: input.image,
    prompt: input.prompt ?? NARRATION_INSTRUCTION,
    onText: input.onText,
    browserAccess: providers?.browserAccess,
  });
}

export function speakText(text: string | undefined): void {
  const line = text?.trim();
  if (!line) return;
  const synth = globalThis.speechSynthesis;
  if (!synth || typeof SpeechSynthesisUtterance === "undefined") {
    throw new Error("speechSynthesis is not available.");
  }
  synth.speak(new SpeechSynthesisUtterance(line));
}

function isBuiltin(name: string): name is VisionProviderName {
  return name === "gemini" || name === "openai" || name === "anthropic" || name === "ollama";
}

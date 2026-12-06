import { encodeImageSource } from "./encode-image";
import { visionCredentials } from "./env";
import { requestEmbedding } from "./embeddings";
import type { EmbeddingsAdapter, SpeechAdapter, VisionAdapter, VisionProviderName } from "./types";
import { requestVisionDescription } from "./vision";

const NAMES: VisionProviderName[] = ["gemini", "openai", "anthropic", "ollama"];
const NARRATION = "Narrate this image in a few spoken sentences.";

export function builtinAdapters(): Array<VisionAdapter | EmbeddingsAdapter | SpeechAdapter> {
  return NAMES.flatMap((name) => [builtinVision(name), builtinEmbeddings(name), builtinSpeech(name)]);
}

function builtinVision(name: VisionProviderName): VisionAdapter {
  return {
    kind: "vision",
    name,
    async describe({ image, prompt, onText }) {
      const credential = requiredCredential(name);
      const encoded = await encodeImageSource(image);
      return requestVisionDescription({ provider: name, credential, image: encoded, prompt, onText });
    },
  };
}

function builtinEmbeddings(name: VisionProviderName): EmbeddingsAdapter {
  return {
    kind: "embeddings",
    name,
    embed({ text }) {
      return requestEmbedding({ provider: name, credential: requiredCredential(name), text });
    },
  };
}

function builtinSpeech(name: VisionProviderName): SpeechAdapter {
  return {
    kind: "speech",
    name,
    async narrate({ image, text, onText }) {
      if (!image) {
        const line = text?.trim();
        if (!line) throw new Error("narration requires an image.");
        return { text: line };
      }
      const credential = requiredCredential(name);
      const encoded = await encodeImageSource(image);
      const spoken = await requestVisionDescription({
        provider: name,
        credential,
        image: encoded,
        prompt: text,
        instruction: NARRATION,
        onText,
        purpose: "narration",
      });
      return { text: spoken };
    },
  };
}

function requiredCredential(name: VisionProviderName): string {
  const credential = visionCredentials(name);
  if (!credential) throw new Error(`${name} provider requires credentials.`);
  return credential;
}

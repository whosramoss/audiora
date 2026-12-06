import type { EncodedImage } from "./encode-image";
import { anthropicBrowserHeader, assertBrowserAccess } from "./env";
import { withProviderDeadline } from "./bounded-read";
import { readProviderText } from "./stream";
import type { VisionProviderName } from "./types";

const MODELS = {
  gemini: "gemini-2.0-flash",
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-haiku-latest",
  ollama: "llava",
} as const;

export async function requestVisionDescription(input: {
  provider: VisionProviderName;
  credential: string;
  image: EncodedImage;
  prompt?: string;
  instruction?: string;
  onText?: (chunk: string) => void;
  purpose?: string;
  browserAccess?: boolean;
}): Promise<string> {
  assertBrowserAccess(input.browserAccess);
  const prompt = visionPrompt(input.instruction, input.prompt);
  return withProviderDeadline(async (signal) => {
    const response = await fetchVision(
      input.provider,
      input.credential,
      input.image,
      prompt,
      input.browserAccess,
      signal,
    );
    if (!response.ok) {
      discard(response);
      throw new Error(`${input.provider} vision request failed (${response.status}).`);
    }

    const text = await readProviderText(response, parserFor(input.provider), input.onText, signal);
    if (!text.trim()) {
      throw new Error(`${input.provider} vision request returned an empty ${input.purpose ?? "description"}.`);
    }
    return text;
  });
}

function visionPrompt(instruction?: string, extra?: string): string {
  const base = instruction?.trim() || "Describe what this image shows.";
  const detail = extra?.trim();
  return detail ? `${base} ${detail}` : base;
}

function discard(response: Response): void {
  response.body?.cancel().catch(() => {});
}

function fetchVision(
  provider: VisionProviderName,
  credential: string,
  image: EncodedImage,
  prompt: string,
  browserAccess: boolean | undefined,
  signal: AbortSignal,
): Promise<Response> {
  switch (provider) {
    case "gemini":
      return fetch(geminiUrl(), {
        method: "POST",
        signal,
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": credential,
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { text: prompt },
                { inlineData: { mimeType: image.mimeType, data: image.base64 } },
              ],
            },
          ],
        }),
      });
    case "openai":
      return fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        signal,
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${credential}`,
        },
        body: JSON.stringify({
          model: MODELS.openai,
          stream: true,
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: prompt },
                {
                  type: "image_url",
                  image_url: { url: `data:${image.mimeType};base64,${image.base64}` },
                },
              ],
            },
          ],
        }),
      });
    case "anthropic":
      return fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        signal,
        headers: {
          "content-type": "application/json",
          "x-api-key": credential,
          "anthropic-version": "2023-06-01",
          ...anthropicBrowserHeader(browserAccess),
        },
        body: JSON.stringify({
          model: MODELS.anthropic,
          max_tokens: 1024,
          stream: true,
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "image",
                  source: { type: "base64", media_type: image.mimeType, data: image.base64 },
                },
                { type: "text", text: prompt },
              ],
            },
          ],
        }),
      });
    case "ollama":
      return fetch(`${credential}/api/chat`, {
        method: "POST",
        signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          model: MODELS.ollama,
          stream: true,
          messages: [{ role: "user", content: prompt, images: [image.base64] }],
        }),
      });
  }
}

function geminiUrl(): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${MODELS.gemini}:streamGenerateContent?alt=sse`;
}

export function parseProviderChunk(provider: VisionProviderName, payload: string): string {
  return parserFor(provider)(payload);
}

function parserFor(provider: VisionProviderName): (payload: string) => string {
  switch (provider) {
    case "gemini":
      return geminiText;
    case "openai":
      return openaiText;
    case "anthropic":
      return anthropicText;
    case "ollama":
      return ollamaText;
  }
}

function geminiText(payload: string): string {
  const json = JSON.parse(payload) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const parts = json.candidates?.[0]?.content?.parts ?? [];
  return parts.map((part) => part.text ?? "").join("");
}

function openaiText(payload: string): string {
  const json = JSON.parse(payload) as {
    choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
  };
  const choice = json.choices?.[0];
  return choice?.delta?.content ?? choice?.message?.content ?? "";
}

function anthropicText(payload: string): string {
  const json = JSON.parse(payload) as {
    type?: string;
    delta?: { text?: string };
    content?: Array<{ text?: string }>;
  };
  if (json.type === "content_block_delta") return json.delta?.text ?? "";
  return (json.content ?? []).map((part) => part.text ?? "").join("");
}

function ollamaText(payload: string): string {
  const json = JSON.parse(payload) as { message?: { content?: string } };
  return json.message?.content ?? "";
}

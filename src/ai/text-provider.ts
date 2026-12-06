import { anthropicBrowserHeader, assertBrowserAccess } from "./env";
import { withProviderDeadline } from "./bounded-read";
import { assertTextVision } from "./registry";
import { readProviderText } from "./stream";
import type { VisionProviderName } from "./types";
import { parseProviderChunk } from "./vision";

const MODELS = {
  gemini: "gemini-2.0-flash",
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-haiku-latest",
  ollama: "llava",
} as const;

const PATCH_PROMPT = [
  "Return one JSON object of synthesizer parameters for the text.",
  "Keys may only be preset fields. Do not include mood, tags, or embedding.",
  "No markdown.",
].join(" ");

export async function requestTextPatch(input: {
  provider: string;
  credential: string;
  text: string;
  onText?: (chunk: string) => void;
  purpose?: string;
  browserAccess?: boolean;
}): Promise<string> {
  return requestProviderText({
    provider: input.provider,
    credential: input.credential,
    prompt: `${PATCH_PROMPT}\nText: ${input.text}`,
    onText: input.onText,
    purpose: input.purpose ?? "text-mapping",
    browserAccess: input.browserAccess,
  });
}

export async function requestProviderText(input: {
  provider: string;
  credential: string;
  prompt: string;
  onText?: (chunk: string) => void;
  purpose: string;
  browserAccess?: boolean;
}): Promise<string> {
  const provider = assertTextVision(input.provider);
  assertBrowserAccess(input.browserAccess);
  return withProviderDeadline(async (signal) => {
    const response = await fetchText(provider, input.credential, input.prompt, input.browserAccess, signal);
    if (!response.ok) {
      response.body?.cancel().catch(() => {});
      throw new Error(`${input.provider} ${input.purpose} request failed (${response.status}).`);
    }
    const text = await readProviderText(
      response,
      (payload) => parseProviderChunk(provider, payload),
      input.onText,
      signal,
    );
    if (!text.trim()) {
      throw new Error(`${input.provider} ${input.purpose} request returned an empty response.`);
    }
    return text;
  });
}

function fetchText(
  provider: VisionProviderName,
  credential: string,
  prompt: string,
  browserAccess: boolean | undefined,
  signal: AbortSignal,
): Promise<Response> {
  switch (provider) {
    case "gemini":
      return fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODELS.gemini}:streamGenerateContent?alt=sse`,
        {
          method: "POST",
          signal,
          headers: { "content-type": "application/json", "x-goog-api-key": credential },
          body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] }),
        },
      );
    case "openai":
      return fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        signal,
        headers: { "content-type": "application/json", authorization: `Bearer ${credential}` },
        body: JSON.stringify({
          model: MODELS.openai,
          stream: true,
          messages: [{ role: "user", content: prompt }],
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
          messages: [{ role: "user", content: [{ type: "text", text: prompt }] }],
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
          messages: [{ role: "user", content: prompt }],
        }),
      });
  }
}

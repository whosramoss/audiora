import { assertBrowserAccess } from "./env";
import type { VisionProviderName } from "./types";

const MODELS = {
  gemini: "text-embedding-004",
  openai: "text-embedding-3-small",
  ollama: "nomic-embed-text",
} as const;

export async function requestEmbedding(input: {
  provider: VisionProviderName;
  credential: string;
  text: string;
  browserAccess?: boolean;
}): Promise<number[]> {
  if (input.provider === "anthropic") {
    throw new Error("anthropic does not provide an embeddings endpoint.");
  }

  assertBrowserAccess(input.browserAccess);
  const response = await fetchEmbedding(input.provider, input.credential, input.text);
  if (!response.ok) {
    throw new Error(`${input.provider} semantic request failed (${response.status}).`);
  }

  const vector = readEmbedding(await response.json());
  if (!vector) throw new Error(`${input.provider} semantic request returned an empty embedding.`);
  return vector;
}

function fetchEmbedding(provider: Exclude<VisionProviderName, "anthropic">, credential: string, text: string): Promise<Response> {
  switch (provider) {
    case "gemini":
      return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELS.gemini}:embedContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": credential },
        body: JSON.stringify({ content: { parts: [{ text }] } }),
      });
    case "openai":
      return fetch("https://api.openai.com/v1/embeddings", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${credential}` },
        body: JSON.stringify({ model: MODELS.openai, input: text }),
      });
    case "ollama":
      return fetch(`${credential}/api/embed`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ model: MODELS.ollama, input: text }),
      });
  }
}

function readEmbedding(payload: unknown): number[] | undefined {
  if (!payload || typeof payload !== "object") return undefined;
  const record = payload as Record<string, unknown>;

  const nested = record.embedding;
  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    const values = asVector((nested as { values?: unknown }).values);
    if (values) return values;
  }

  const direct = asVector(nested);
  if (direct) return direct;

  if (Array.isArray(record.data) && record.data[0] && typeof record.data[0] === "object") {
    const fromData = asVector((record.data[0] as { embedding?: unknown }).embedding);
    if (fromData) return fromData;
  }

  if (Array.isArray(record.embeddings)) return asVector(record.embeddings[0]);
  return undefined;
}

function asVector(value: unknown): number[] | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  const vector: number[] = [];
  for (const item of value) {
    if (typeof item !== "number" || !Number.isFinite(item)) return undefined;
    vector.push(item);
  }
  return vector;
}

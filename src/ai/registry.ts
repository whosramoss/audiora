import { builtinAdapters } from "./builtin-providers";
import { visionCredentials } from "./env";
import type {
  EmbeddingsAdapter,
  SpeechAdapter,
  SpeechOutput,
  VisionAdapter,
  VisionProviderName,
} from "./types";

const visions = new Map<string, VisionAdapter>();
const embeddings = new Map<string, EmbeddingsAdapter>();
const speeches = new Map<string, SpeechAdapter>();
let ready = false;

export function registerProvider(
  adapter: VisionAdapter | EmbeddingsAdapter | SpeechAdapter,
  options?: { replace?: boolean },
): void {
  if (adapter.name === "browser" || adapter.name === "local") {
    throw new Error(`"${adapter.name}" is a package path and cannot be registered.`);
  }
  ensureBuiltins();
  const registry = registryFor(adapter.kind);
  if (registry.has(adapter.name) && !options?.replace) {
    throw new Error(
      isBuiltinVision(adapter.name)
        ? `Built-in provider "${adapter.name}" cannot be replaced.`
        : `Provider "${adapter.name}" is already registered.`,
    );
  }
  store(adapter);
}

export function resolveVision(name: string): VisionAdapter | undefined {
  const adapter = visions.get(requireKnown(name, visions, "vision"));
  if (!adapter) throw new Error(`Unknown vision provider "${name}".`);
  if (isBuiltinVision(name) && !visionCredentials(name)) return undefined;
  return adapter;
}

export function resolveEmbeddings(name: string): EmbeddingsAdapter | undefined {
  const adapter = embeddings.get(requireKnown(name, embeddings, "embeddings"));
  if (!adapter) throw new Error(`Unknown embeddings provider "${name}".`);
  if (isBuiltinVision(name) && !visionCredentials(name)) return undefined;
  return adapter;
}

export function resolveSpeech(name: string): SpeechAdapter {
  const adapter = speeches.get(requireKnown(name, speeches, "speech"));
  if (!adapter) throw new Error(`Unknown speech provider "${name}".`);
  return adapter;
}

export function assertTextVision(name: string): VisionProviderName {
  ensureBuiltins();
  if (isBuiltinVision(name)) return name;
  if (!visions.has(name)) throw new Error(`Unknown vision provider "${name}".`);
  throw new Error(`Vision provider "${name}" does not provide text completion.`);
}

export function narrationValue(output: SpeechOutput): string | SpeechOutput {
  if ("audio" in output && output.audio instanceof ArrayBuffer) return output;
  const text = output.text?.trim();
  if (!text) throw new Error("speech provider returned an empty narration.");
  return text;
}

function ensureBuiltins(): void {
  if (ready) return;
  ready = true;
  for (const adapter of builtinAdapters()) store(adapter);
}

function registryFor(
  kind: "vision" | "embeddings" | "speech",
): Map<string, VisionAdapter> | Map<string, EmbeddingsAdapter> | Map<string, SpeechAdapter> {
  if (kind === "vision") return visions;
  if (kind === "embeddings") return embeddings;
  return speeches;
}

function store(adapter: VisionAdapter | EmbeddingsAdapter | SpeechAdapter): void {
  if (adapter.kind === "vision") visions.set(adapter.name, adapter);
  else if (adapter.kind === "embeddings") embeddings.set(adapter.name, adapter);
  else speeches.set(adapter.name, adapter);
}

function requireKnown(name: string, registry: Map<string, unknown>, kind: string): string {
  ensureBuiltins();
  if (!registry.has(name)) throw new Error(`Unknown ${kind} provider "${name}".`);
  return name;
}

function isBuiltinVision(name: string): name is VisionProviderName {
  return name === "gemini" || name === "openai" || name === "anthropic" || name === "ollama";
}

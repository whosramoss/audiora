import type { VisionProviderName } from "./types";

const KEY_BY_PROVIDER: Record<Exclude<VisionProviderName, "ollama">, string> = {
  gemini: "GEMINI_API_KEY",
  openai: "OPENAI_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
};

export function readEnv(name: string): string | undefined {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  const value = proc?.env?.[name];
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function ollamaHost(): string {
  return assertOllamaHost(readEnv("OLLAMA_HOST") ?? "http://127.0.0.1:11434");
}

export function assertOllamaHost(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("OLLAMA_HOST must be https, or http on localhost.");
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  const loopback = hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
  const pathless = url.pathname === "/" || url.pathname === "";
  const open =
    !url.username &&
    !url.password &&
    !url.search &&
    !url.hash &&
    pathless &&
    (url.protocol === "https:" || (url.protocol === "http:" && loopback));
  if (!open) throw new Error("OLLAMA_HOST must be https, or http on localhost.");
  return url.origin;
}

export function visionCredentials(provider: string): string | undefined {
  if (provider === "ollama") return ollamaHost();
  if (provider !== "gemini" && provider !== "openai" && provider !== "anthropic") return undefined;
  return readEnv(KEY_BY_PROVIDER[provider]);
}

export function assertBrowserAccess(browserAccess: boolean | undefined): void {
  if (typeof window === "undefined") return;
  if (browserAccess) return;
  throw new Error("Set providers.browserAccess to call a provider from the browser.");
}

export function anthropicBrowserHeader(browserAccess: boolean | undefined): Record<string, string> {
  if (typeof window === "undefined" || !browserAccess) return {};
  return { "anthropic-dangerous-direct-browser-access": "true" };
}

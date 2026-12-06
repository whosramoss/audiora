import type { Audiora, AudioraProviders } from "./Audiora";
import type { Multimodal } from "./ai/types";

type AttachModule = typeof import("./ai/attach");

const ASYNC_METHODS = [
  "analyze",
  "playSoundscape",
  "describe",
  "soundify",
  "interpret",
  "narrate",
  "explore",
] as const;

let attachModule: Promise<AttachModule> | undefined;

export function loadAttach(): Promise<AttachModule> {
  attachModule ??= import("./ai/attach");
  return attachModule;
}

export function bindLazyMultimodal(target: Audiora, providers?: AudioraProviders): void {
  let attached: Promise<Audiora & Multimodal> | undefined;
  const ensure = (): Promise<Audiora & Multimodal> => {
    attached ??= loadAttach().then(({ attachMultimodal }) =>
      attachMultimodal(target, providers ? { providers } : undefined),
    );
    return attached;
  };

  const host = target as unknown as Record<string, (...args: unknown[]) => unknown>;
  for (const name of ASYNC_METHODS) {
    host[name] = (...args: unknown[]) =>
      ensure().then((api) => (api[name] as (...inner: unknown[]) => unknown)(...args));
  }
  host.speak = ((value?: unknown) => ensure().then((api) => api.speak(value as never))) as (
    ...args: unknown[]
  ) => unknown;
}

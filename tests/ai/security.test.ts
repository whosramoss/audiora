import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";
import { Audiora } from "../../src/Audiora";
import { PROVIDER_BYTE_LIMIT } from "../../src/ai/bounded-read";
import { encodeImageSource } from "../../src/ai/encode-image";
import { ollamaHost } from "../../src/ai/env";
import { registerProvider, resolveSpeech } from "../../src/ai/registry";
import { readProviderText } from "../../src/ai/stream";
import { requestVisionDescription } from "../../src/ai/vision";

const originalFetch = globalThis.fetch;
const png = Uint8Array.from([137, 80, 78, 71]);
const image = { base64: "aa", mimeType: "image/png" };

let fetches = 0;
let lastInit: RequestInit | undefined;
let next: () => Response = () => {
  throw new Error("unexpected fetch");
};

describe("security limits", { concurrency: 1 }, () => {
  beforeEach(() => {
    fetches = 0;
    lastInit = undefined;
    globalThis.fetch = async (_input, init) => {
      fetches += 1;
      lastInit = init;
      return next();
    };
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    clearWindow();
  });

  test("unsafe image URLs do not fetch", async () => {
    const blocked = ["", "file:///etc/passwd", "data:image/png;base64,aaaa", "http://evil.example/a.png", "https://user:secret@cdn.example/a.png"];
    for (const source of blocked) {
      const before = fetches;
      await assert.rejects(() => encodeImageSource(source));
      assert.equal(fetches, before, source);
    }
  });

  test("https image fetch omits credentials and follows no redirect", async () => {
    next = () => imageResponse(png, 200, "image/png");
    const encoded = await encodeImageSource("https://cdn.example/a.png");
    assert.equal(fetches, 1);
    assert.equal(lastInit?.credentials, "omit");
    assert.equal(lastInit?.redirect, "manual");
    assert.ok(lastInit?.signal instanceof AbortSignal);
    assert.equal(encoded.base64, Buffer.from(png).toString("base64"));
    assert.equal(encoded.mimeType, "image/png");
  });

  test("redirects and non-images are not encoded", async () => {
    next = () => new Response("moved", { status: 302, headers: { location: "https://evil.example/x" } });
    await assert.rejects(() => encodeImageSource("https://cdn.example/go.png"), /image URL must not redirect\./);

    next = () => new Response("<html>", { status: 200, headers: { "content-type": "text/html" } });
    await assert.rejects(() => encodeImageSource("https://cdn.example/page.png"), /image response must be an image\./);
  });

  test("oversized image and stream responses stop at the byte cap", async () => {
    next = () =>
      new Response(new Uint8Array(8), {
        status: 200,
        headers: { "content-type": "image/png", "content-length": String(PROVIDER_BYTE_LIMIT + 1) },
      });
    await assert.rejects(() => encodeImageSource("https://cdn.example/huge.png"), /response exceeds 5242880 bytes\./);

    let cancelled = false;
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(PROVIDER_BYTE_LIMIT + 1));
      },
      cancel() {
        cancelled = true;
      },
    });
    await assert.rejects(
      () => readProviderText(new Response(stream), () => "x", undefined, new AbortController().signal),
      /response exceeds 5242880 bytes\./,
    );
    assert.equal(cancelled, true);
  });

  test("OLLAMA_HOST accepts only an origin", () => {
    const saved = process.env.OLLAMA_HOST;
    try {
      delete process.env.OLLAMA_HOST;
      assert.equal(ollamaHost(), "http://127.0.0.1:11434");
      process.env.OLLAMA_HOST = "http://127.0.0.1:11434@evil.example";
      assert.throws(() => ollamaHost(), /OLLAMA_HOST must be https, or http on localhost\./);
    } finally {
      if (saved === undefined) delete process.env.OLLAMA_HOST;
      else process.env.OLLAMA_HOST = saved;
    }
  });

  test("browser provider calls require browserAccess", async () => {
    globalThis.window = {} as Window & typeof globalThis;
    next = () => new Response("no", { status: 401 });

    await assert.rejects(
      () => requestVisionDescription({ provider: "anthropic", credential: "k", image }),
      /Set providers\.browserAccess to call a provider from the browser\./,
    );
    assert.equal(fetches, 0);

    await assert.rejects(
      () => requestVisionDescription({ provider: "anthropic", credential: "k", image, browserAccess: true }),
      /anthropic vision request failed \(401\)\./,
    );
    assert.equal(fetches, 1);
    assert.equal(header("anthropic-dangerous-direct-browser-access"), "true");

    clearWindow();
    await assert.rejects(
      () => requestVisionDescription({ provider: "anthropic", credential: "k", image, browserAccess: true }),
      /anthropic vision request failed \(401\)\./,
    );
    assert.equal(header("anthropic-dangerous-direct-browser-access"), undefined);
  });

  test("occupied provider names require replace", () => {
    assert.throws(
      () =>
        registerProvider({
          kind: "vision",
          name: "gemini",
          async describe() {
            return "nope";
          },
        }),
      /Built-in provider "gemini" cannot be replaced\./,
    );

    const first = {
      kind: "speech" as const,
      name: "studio",
      async narrate() {
        return { text: "one" };
      },
    };
    const second = {
      kind: "speech" as const,
      name: "studio",
      async narrate() {
        return { text: "two" };
      },
    };
    registerProvider(first);
    assert.throws(() => registerProvider(second), /Provider "studio" is already registered\./);
    registerProvider(second, { replace: true });
    assert.equal(resolveSpeech("studio"), second);
  });

  test("speech audio uses the master and stop() while idle", async () => {
    const sources: SpeechSource[] = [];
    let gains = 0;
    const master = gain("master");
    class FakeAudioContext {
      destination = { id: "destination" };
      sampleRate = 8000;
      currentTime = 0;
      state = "running";
      createGain() {
        gains += 1;
        return gains === 1 ? master : gain("gain");
      }
      createAnalyser() {
        return gain("analyser");
      }
      createConvolver() {
        return gain("convolver");
      }
      createBuffer(_channels: number, length: number) {
        return { getChannelData: () => new Float32Array(length) };
      }
      createBufferSource(): SpeechSource {
        const source: SpeechSource = {
          buffer: null,
          connected: undefined,
          stopped: false,
          connect(target) {
            source.connected = target;
          },
          start() {},
          stop() {
            source.stopped = true;
          },
          disconnect() {},
          onended: null,
        };
        sources.push(source);
        return source;
      }
      decodeAudioData() {
        return Promise.resolve({ duration: 1 });
      }
      suspend() {
        return Promise.resolve();
      }
    }

    globalThis.AudioContext = FakeAudioContext as unknown as typeof AudioContext;
    globalThis.window = { AudioContext: FakeAudioContext } as unknown as Window & typeof globalThis;

    const audiora = new Audiora();
    await audiora.playDetachedAudio(new Uint8Array([82, 73, 70, 70]).buffer);
    assert.equal(audiora.playing, false);
    assert.equal(sources[0]?.connected?.id, "master");

    audiora.stop();
    assert.equal(audiora.playing, false);
    assert.equal(sources[0]?.stopped, true);
  });
});

type SpeechSource = {
  buffer: unknown;
  connected: { id?: string } | undefined;
  stopped: boolean;
  connect: (target: { id?: string }) => void;
  start: () => void;
  stop: () => void;
  disconnect: () => void;
  onended: (() => void) | null;
};

function imageResponse(bytes: Uint8Array, status: number, type: string): Response {
  return new Response(bytes, { status, headers: { "content-type": type } });
}

function header(name: string): string | undefined {
  const headers = lastInit?.headers;
  if (!headers || typeof headers !== "object" || headers instanceof Headers) return undefined;
  return (headers as Record<string, string>)[name];
}

function gain(id: string) {
  return {
    id,
    gain: { value: 0 },
    fftSize: 0,
    smoothingTimeConstant: 0,
    buffer: null as unknown,
    connect() {},
  };
}

function clearWindow(): void {
  try {
    delete (globalThis as { window?: unknown }).window;
  } catch {
    (globalThis as { window?: unknown }).window = undefined;
  }
}

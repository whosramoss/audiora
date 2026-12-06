import type { ImageSource } from "../core/image";
import { assertWithinLimit, providerDeadline, readBounded } from "./bounded-read";

export type EncodedImage = {
  base64: string;
  mimeType: string;
};

const LOOPBACK = new Set(["localhost", "127.0.0.1", "::1"]);

export function assertImageUrl(source: string): URL {
  const trimmed = source.trim();
  if (!trimmed) throw new Error("image URL is empty.");
  const base = typeof document !== "undefined" ? document.baseURI : undefined;
  let url: URL;
  try {
    url = new URL(trimmed, base);
  } catch {
    throw new Error("image URL must be https, or http on localhost.");
  }
  if (url.username || url.password) throw new Error("image URL must not include credentials.");
  const loopback = LOOPBACK.has(url.hostname.replace(/^\[|\]$/g, ""));
  const allowed =
    url.protocol === "https:" ||
    url.protocol === "blob:" ||
    (url.protocol === "http:" && loopback);
  if (!allowed) throw new Error("image URL must be https, or http on localhost.");
  return url;
}

export async function encodeImageSource(image: ImageSource): Promise<EncodedImage> {
  if (typeof image === "string") return encodeRemote(assertImageUrl(image));
  if (image instanceof HTMLImageElement) return encodeImageElement(image);
  assertWithinLimit(image.size);
  return encodeBytes(new Uint8Array(await image.arrayBuffer()), image.type);
}

async function encodeRemote(url: URL): Promise<EncodedImage> {
  const deadline = providerDeadline();
  try {
    const response = await fetch(url.href, {
      credentials: "omit",
      redirect: "manual",
      signal: deadline.signal,
    });
    if (isRedirect(response)) {
      discard(response);
      throw new Error("image URL must not redirect.");
    }
    if (!response.ok) {
      discard(response);
      throw new Error(`Failed to read image (${response.status}).`);
    }
    const mimeType = mediaType(response.headers.get("content-type") ?? "");
    if (!mimeType.startsWith("image/")) {
      discard(response);
      throw new Error("image response must be an image.");
    }
    const bytes = await readBounded(response, deadline.signal);
    return { base64: bytesToBase64(bytes), mimeType };
  } catch (error) {
    if (deadline.signal.aborted) throw new Error("request timed out.");
    throw error;
  } finally {
    deadline.cancel();
  }
}

function encodeBytes(bytes: Uint8Array, type: string): EncodedImage {
  assertWithinLimit(bytes.byteLength);
  const mimeType = mediaType(type);
  if (mimeType && !mimeType.startsWith("image/")) throw new Error("image response must be an image.");
  return { base64: bytesToBase64(bytes), mimeType: mimeType || "image/png" };
}

function mediaType(value: string): string {
  return value.split(";")[0]?.trim().toLowerCase() ?? "";
}

function isRedirect(response: Response): boolean {
  return response.type === "opaqueredirect" || (response.status >= 300 && response.status < 400);
}

function discard(response: Response): void {
  response.body?.cancel().catch(() => {});
}

function encodeImageElement(image: HTMLImageElement): Promise<EncodedImage> {
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Failed to encode image.");
  context.drawImage(image, 0, 0);

  return new Promise((resolve, reject) => {
    canvas.toBlob(async (blob) => {
      try {
        if (!blob) throw new Error("Failed to encode image.");
        assertWithinLimit(blob.size);
        const bytes = new Uint8Array(await blob.arrayBuffer());
        resolve(encodeBytes(bytes, "image/png"));
      } catch (error) {
        reject(error instanceof Error ? error : new Error("Failed to encode image."));
      }
    }, "image/png");
  });
}

function bytesToBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  const chunk = 0x2000;
  for (let i = 0; i < bytes.length; i += chunk) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + chunk)));
  }
  return btoa(parts.join(""));
}

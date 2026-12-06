import type { ImageSource } from "../core/image";

export type EncodedImage = {
  base64: string;
  mimeType: string;
};

export async function encodeImageSource(image: ImageSource): Promise<EncodedImage> {
  if (typeof image === "string") return encodeResponse(await fetch(image));
  if (image instanceof HTMLImageElement) return encodeImageElement(image);

  const bytes = new Uint8Array(await image.arrayBuffer());
  return { base64: bytesToBase64(bytes), mimeType: image.type || "image/png" };
}

async function encodeResponse(response: Response): Promise<EncodedImage> {
  if (!response.ok) {
    throw new Error(`Failed to read image (${response.status}).`);
  }
  const mimeType = response.headers.get("content-type")?.split(";")[0]?.trim() || "image/png";
  const bytes = new Uint8Array(await response.arrayBuffer());
  return { base64: bytesToBase64(bytes), mimeType };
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
      if (!blob) {
        reject(new Error("Failed to encode image."));
        return;
      }
      const bytes = new Uint8Array(await blob.arrayBuffer());
      resolve({ base64: bytesToBase64(bytes), mimeType: "image/png" });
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

import { rgbToHsl } from "../core/utils";
import type { LoadedImageSample } from "../Audiora";

export type AverageColor = { h: number; s: number; l: number };

export function averageColor(pixels: Uint8ClampedArray): AverageColor {
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;

  for (let i = 0; i < pixels.length; i += 4) {
    r += pixels[i];
    g += pixels[i + 1];
    b += pixels[i + 2];
    n += 1;
  }

  if (n === 0) return { h: 0, s: 0, l: 0 };

  const hsl = rgbToHsl(r / n, g / n, b / n);
  return { h: hsl.h, s: hsl.s_hsv, l: hsl.l };
}

export function measuredDescription(sample: LoadedImageSample, color: AverageColor): string {
  const hue = Math.round(color.h);
  const saturation = color.s.toFixed(2);
  const lightness = Math.round(color.l);
  return `Measured image ${sample.width}×${sample.height} px, ${sample.blockCount} blocks. Average hue ${hue}°, saturation ${saturation}, lightness ${lightness}.`;
}

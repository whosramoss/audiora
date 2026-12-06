import type { LoadedImageSample } from "../Audiora";
import { rgbToHsl } from "../core/utils";
import type { ColorAnalysis } from "./types";

const HUE_BINS = 12;
const NEUTRAL_SATURATION = 0.08;

type Bin = { h: number; s: number; l: number; n: number };

export function analyzeColor(sample: LoadedImageSample): ColorAnalysis {
  const bins: Bin[] = Array.from({ length: HUE_BINS }, () => ({ h: 0, s: 0, l: 0, n: 0 }));
  const neutral: Bin = { h: 0, s: 0, l: 0, n: 0 };
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;

  const pixels = sample.pixels;
  for (let i = 0; i < pixels.length; i += 4) {
    const pr = pixels[i];
    const pg = pixels[i + 1];
    const pb = pixels[i + 2];
    r += pr;
    g += pg;
    b += pb;
    n += 1;

    const hsl = rgbToHsl(pr, pg, pb);
    const bin = hsl.s_hsv < NEUTRAL_SATURATION ? neutral : bins[hueIndex(hsl.h)];
    bin.h += hsl.h;
    bin.s += hsl.s_hsv;
    bin.l += hsl.l;
    bin.n += 1;
  }

  const mean = n === 0 ? { h: 0, s_hsv: 0, l: 0 } : rgbToHsl(r / n, g / n, b / n);
  const palette = [...bins, neutral]
    .filter((bin) => bin.n > 0)
    .map((bin) => ({
      h: bin.h / bin.n,
      s: bin.s / bin.n,
      l: bin.l / bin.n,
      weight: n === 0 ? 0 : bin.n / n,
    }))
    .sort((a, b) => b.weight - a.weight);

  return {
    width: sample.width,
    height: sample.height,
    blockCount: sample.blockCount,
    average: { h: mean.h, s: mean.s_hsv, l: mean.l },
    palette,
  };
}

function hueIndex(hue: number): number {
  const index = Math.floor((hue / 360) * HUE_BINS);
  return Math.min(HUE_BINS - 1, Math.max(0, index));
}

import { PRESETS } from "../core/presets";
import type { PresetData } from "../core/types";
import { clamp } from "../core/utils";
import type { ColorAnalysis, Soundscape } from "./types";

export function mapImageSound(color: ColorAnalysis): Soundscape {
  const entries = Object.entries(PRESETS);
  if (entries.length === 0) throw new Error("No presets are available for sound mapping.");

  const characters = entries.map(([name, candidate]) => ({
    name,
    candidate,
    lightness: presetLightness(candidate),
    saturation: presetSaturation(candidate),
  }));
  const lightness = normalize(characters.map((item) => item.lightness));
  const saturation = normalize(characters.map((item) => item.saturation));
  const targetLightness = clamp(color.average.l / 100, 0, 1);
  const targetSaturation = clamp(color.average.s, 0, 1);

  let label = characters[0].name;
  let patch = characters[0].candidate;
  let best = Number.POSITIVE_INFINITY;

  for (let i = 0; i < characters.length; i++) {
    const item = characters[i];
    const dl = lightness[i] - targetLightness;
    const ds = saturation[i] - targetSaturation;
    const distance = dl * dl + ds * ds;
    if (distance < best || (distance === best && item.name < label)) {
      best = distance;
      label = item.name;
      patch = item.candidate;
    }
  }

  return { source: "image", label, patch: { ...patch } };
}

function presetLightness(patch: PresetData): number {
  const filter = unit(Math.log(Math.max(patch.filter_base, 20)), Math.log(20), Math.log(20000));
  const note = unit(patch.base_note, 20, 2000);
  const bass = 1 - unit(patch.bass_gain, -20, 20);
  return filter * 0.5 + note * 0.3 + bass * 0.2;
}

function presetSaturation(patch: PresetData): number {
  return (
    unit(patch.resonance, 0.1, 30) * 0.5 +
    clamp(patch.tremolo_depth, 0, 1) * 0.25 +
    clamp(patch.fifth_lvl, 0, 1) * 0.25
  );
}

function normalize(values: number[]): number[] {
  const min = Math.min(...values);
  const max = Math.max(...values);
  return values.map((value) => (max === min ? 0.5 : (value - min) / (max - min)));
}

function unit(value: number, min: number, max: number): number {
  if (max === min) return 0;
  return clamp((value - min) / (max - min), 0, 1);
}

import { SCALES, STATE_KEYS } from "../core/constants";
import type { PresetData } from "../core/types";

const OSC_TYPES = ["sine", "square", "sawtooth", "triangle", "pulse", "organ", "bell"] as const;
const SCAN_MODES = ["linear", "vertical", "zigzag", "drift", "spiral"] as const;
const TIMING_MODES = ["expressive", "stable"] as const;

const STRING_KEYS = {
  osc_type: OSC_TYPES,
  scan_mode: SCAN_MODES,
  timing_mode: TIMING_MODES,
} as const;

type StringKey = keyof typeof STRING_KEYS;

const NUMBER_RULES: Record<Exclude<keyof PresetData, StringKey | "scale_name">, { min: number; max: number; integer?: boolean }> = {
  base_note: { min: 20, max: 2000 },
  bpm: { min: 20, max: 300, integer: true },
  speed: { min: 0.1, max: 10 },
  note_mult: { min: 0.01, max: 2 },
  volume: { min: 0, max: 1 },
  fifth_lvl: { min: 0, max: 1 },
  oct_lvl: { min: 0, max: 1 },
  reverb_mix: { min: 0, max: 1 },
  tremolo_depth: { min: 0, max: 1 },
  pan_amount: { min: 0, max: 1 },
  timing_intensity: { min: 0, max: 1 },
  vibrato_rate: { min: 0, max: 20 },
  vibrato_depth: { min: 0, max: 100 },
  tremolo_rate: { min: 0, max: 30 },
  filter_base: { min: 20, max: 20000 },
  filter_track: { min: 0, max: 10000 },
  resonance: { min: 0.1, max: 30 },
  reverb_time: { min: 0.1, max: 10 },
  bass_gain: { min: -20, max: 20 },
  block_w: { min: 4, max: 200, integer: true },
  block_h: { min: 4, max: 200, integer: true },
};

const PRESET_KEYS = new Set<string>(STATE_KEYS);

export function sanitizePatch(raw: unknown, current: PresetData): Partial<PresetData> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};

  const patch: Partial<PresetData> = {};
  const writable = patch as Record<string, string | number>;
  for (const [key, value] of Object.entries(raw)) {
    if (!PRESET_KEYS.has(key)) continue;
    const field = key as keyof PresetData;
    if (field === "scale_name") {
      patch.scale_name = sanitizeScale(value, current.scale_name);
      continue;
    }
    if (isStringKey(field)) {
      writable[field] = sanitizeString(value, STRING_KEYS[field], current[field]);
      continue;
    }
    const number = asNumber(value);
    if (number === undefined) continue;
    const rule = NUMBER_RULES[field];
    const rounded = rule.integer ? Math.round(number) : number;
    writable[field] = clamp(rounded, rule.min, rule.max);
  }
  return patch;
}

function isStringKey(key: keyof PresetData): key is StringKey {
  return key in STRING_KEYS;
}

function sanitizeScale(value: unknown, current: string): string {
  if (typeof value !== "string") return current;
  return SCALES.some((scale) => scale.name === value) ? value : current;
}

function sanitizeString(value: unknown, allowed: readonly string[], current: string): string {
  return typeof value === "string" && allowed.includes(value) ? value : current;
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

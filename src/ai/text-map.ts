import { STATE_KEYS } from "../core/constants";
import { PRESETS } from "../core/presets";
import type { PresetData } from "../core/types";
import type { Soundscape } from "./types";

const SLOW_REVERB_WORDS = new Set(["calm", "sea"]);

export function presetFromCapture(snap: Partial<PresetData>): PresetData {
  const patch = {} as PresetData;
  for (const key of STATE_KEYS) {
    const value = snap[key];
    if (typeof value !== "number" && typeof value !== "string") {
      throw new Error("text-mapping requires the current preset.");
    }
    (patch as unknown as Record<string, string | number>)[key] = value;
  }
  return patch;
}

export function mapTextLexicon(text: string, current: PresetData): Soundscape {
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  if (!words.some((word) => SLOW_REVERB_WORDS.has(word))) {
    return { source: "text", label: "current", patch: { ...current } };
  }

  const chosen = slowReverbPreset(current);
  if (!chosen) return { source: "text", label: "current", patch: { ...current } };
  return { source: "text", label: chosen.name, patch: { ...chosen.patch } };
}

export function parseModelPatch(raw: string): unknown {
  const fenced = raw.trim().match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1] : raw;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new Error("text-mapping provider did not return a JSON object.");
  }
  try {
    return JSON.parse(body.slice(start, end + 1)) as unknown;
  } catch {
    throw new Error("text-mapping provider did not return a JSON object.");
  }
}

function slowReverbPreset(current: PresetData): { name: string; patch: PresetData } | undefined {
  let best: { name: string; patch: PresetData } | undefined;
  for (const [name, patch] of Object.entries(PRESETS)) {
    if (!(patch.bpm < current.bpm && patch.reverb_mix > current.reverb_mix)) continue;
    if (!best || slower(patch, best.patch, name, best.name)) best = { name, patch };
  }
  return best;
}

function slower(patch: PresetData, best: PresetData, name: string, bestName: string): boolean {
  if (patch.bpm !== best.bpm) return patch.bpm < best.bpm;
  if (patch.reverb_mix !== best.reverb_mix) return patch.reverb_mix > best.reverb_mix;
  return name < bestName;
}

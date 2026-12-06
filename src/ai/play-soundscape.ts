import type { PresetData } from "../core/types";
import { sanitizePatch } from "./sanitize";
import { presetFromCapture } from "./text-map";
import type { Soundscape } from "./types";

export function soundscapePatch(soundscape: unknown, current: Partial<PresetData>): Partial<PresetData> {
  if (!isSoundscape(soundscape)) {
    throw new Error("play requires a soundscape with source, label, and patch.");
  }
  return sanitizePatch(soundscape.patch, presetFromCapture(current));
}

function isSoundscape(value: unknown): value is Soundscape {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Partial<Soundscape>;
  return (
    (record.source === "image" || record.source === "text" || record.source === "prompt") &&
    typeof record.label === "string" &&
    !!record.patch &&
    typeof record.patch === "object" &&
    !Array.isArray(record.patch)
  );
}

import type { Audiora } from "../Audiora";
import type { ImageSource } from "../core/image";
import { PRESETS } from "../core/presets";
import { sanitizePatch } from "./sanitize";
import { presetFromCapture } from "./text-map";
import type { AnalyzeInput, AnalyzeResult, ShortcutOptions, Soundscape } from "./types";

type Analyze = (input: AnalyzeInput) => Promise<AnalyzeResult>;

export function bindShortcuts(audiora: Audiora, analyze: Analyze) {
  function describe(image: ImageSource, options?: ShortcutOptions): Promise<AnalyzeResult> {
    return analyze({ image, tasks: ["description"], prompt: options?.prompt, onText: options?.onText });
  }

  function soundify(image: ImageSource, options?: ShortcutOptions): Promise<AnalyzeResult> {
    return analyze({
      image,
      tasks: ["color-analysis", "sound-mapping"],
      prompt: options?.prompt,
      onText: options?.onText,
    });
  }

  async function interpret(image: ImageSource, options?: ShortcutOptions): Promise<AnalyzeResult> {
    const described = await analyze({
      image,
      tasks: ["description"],
      prompt: options?.prompt,
      onText: options?.onText,
    });
    const mapped = await analyze({
      text: described.description ?? "",
      tasks: ["text-mapping"],
      onText: options?.onText,
    });
    return { description: described.description, soundscape: mapped.soundscape };
  }

  function narrate(image: ImageSource, options?: ShortcutOptions): Promise<AnalyzeResult> {
    return analyze({ image, tasks: ["narration"], prompt: options?.prompt, onText: options?.onText });
  }

  async function explore(image: ImageSource): Promise<AnalyzeResult> {
    await analyze({ image, tasks: ["soundscape"] });
    const current = presetFromCapture(audiora.captureParams());
    const soundscapes: Soundscape[] = Object.entries(PRESETS).map(([label, patch]) => ({
      source: "image",
      label,
      patch: { ...current, ...sanitizePatch(patch, current) },
    }));
    return { soundscapes };
  }

  return { describe, soundify, interpret, narrate, explore };
}

import {
  Audiora as AudioraClass,
  type AudioraMode,
  type AudioraProviders,
  type ImageSource,
  type LiveOptions,
  type RenderOptions,
  type VisionProviderName,
} from "./Audiora";
import type { Multimodal } from "./ai/types";

export type Audiora = AudioraClass;

export const Audiora = AudioraClass as unknown as {
  new (options: LiveOptions & { mode: "multimodal" }): AudioraClass & Multimodal;
  new (options: LiveOptions & { providers: AudioraProviders }): AudioraClass & Multimodal;
  new (options?: LiveOptions): AudioraClass;
};

export type { AudioraMode, AudioraProviders, ImageSource, LiveOptions, RenderOptions, VisionProviderName };
export { PRESETS } from "./core/presets";
export {
  DEFAULT_PRESET,
  FORMAT,
  RANGE_KEYS,
  SELECT_KEYS,
} from "./core/constants";
export type { PresetData } from "./core/types";
export type {
  AudioraEventType,
  AudioraStartEvent,
  AudioraStopEvent,
  AudioraNotePlayEvent,
  AudioraImageLoadEvent,
  AudioraErrorEvent,
  AudioraEvent,
  AudioraEventMap,
} from "./core/events";

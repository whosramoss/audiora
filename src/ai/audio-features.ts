import type { AudioIntelligence } from "./types";

const FRAME = 2048;
const HOP = 1024;
const SPARSE_RMS = 0.05;
const DENSE_RMS = 0.2;
const BRIGHT_HZ = 2500;
const DARK_HZ = 800;

export type PcmSource = {
  readonly duration: number;
  readonly sampleRate: number;
  readonly numberOfChannels: number;
  readonly length: number;
  getChannelData(channel: number): Float32Array;
};

const HANN = new Float32Array(FRAME);
for (let i = 0; i < FRAME; i++) {
  HANN[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (FRAME - 1)));
}

export function measureAudio(buffer: PcmSource): AudioIntelligence {
  if (buffer.length < 2 || buffer.sampleRate <= 0 || buffer.numberOfChannels < 1) {
    throw new Error("audio-intelligence requires a buffer with samples.");
  }

  const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index));
  const peak = peakOf(channels);
  const rms = rmsOf(channels);
  const zeroCrossingRate = zeroCrossingOf(channels);
  const spectralCentroid = centroidOf(channels, buffer.sampleRate);
  const label = labelOf(rms, spectralCentroid);
  const summary = localSummary({
    duration: buffer.duration,
    peak,
    rms,
    zeroCrossingRate,
    spectralCentroid,
    label,
  });

  return {
    duration: buffer.duration,
    sampleRate: buffer.sampleRate,
    channels: buffer.numberOfChannels,
    peak,
    rms,
    zeroCrossingRate,
    spectralCentroid,
    label,
    summary,
  };
}

function labelOf(rms: number, centroid: number): AudioIntelligence["label"] {
  if (rms < SPARSE_RMS) return "sparse";
  if (centroid >= BRIGHT_HZ) return "bright";
  if (centroid < DARK_HZ) return "dark";
  if (rms >= DENSE_RMS) return "dense";
  return "warm";
}

function localSummary(input: {
  duration: number;
  peak: number;
  rms: number;
  zeroCrossingRate: number;
  spectralCentroid: number;
  label: AudioIntelligence["label"];
}): string {
  return [
    `Duration ${input.duration.toFixed(2)} s`,
    `peak ${input.peak.toFixed(2)}`,
    `RMS ${input.rms.toFixed(2)}`,
    `zero-crossing rate ${input.zeroCrossingRate.toFixed(2)}`,
    `spectral centroid ${Math.round(input.spectralCentroid)} Hz`,
    `Label: ${input.label}.`,
  ].join(", ");
}

function peakOf(channels: Float32Array[]): number {
  let peak = 0;
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i++) peak = Math.max(peak, Math.abs(channel[i]));
  }
  return peak;
}

function rmsOf(channels: Float32Array[]): number {
  let sum = 0;
  let count = 0;
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i++) {
      sum += channel[i] * channel[i];
      count += 1;
    }
  }
  return count === 0 ? 0 : Math.sqrt(sum / count);
}

function zeroCrossingOf(channels: Float32Array[]): number {
  let rate = 0;
  for (const channel of channels) {
    let crossings = 0;
    let previous = channel[0] >= 0 ? 1 : -1;
    for (let i = 1; i < channel.length; i++) {
      const next = channel[i] >= 0 ? 1 : -1;
      if (next !== previous) crossings += 1;
      previous = next;
    }
    rate += crossings / (channel.length - 1);
  }
  return rate / channels.length;
}

function centroidOf(channels: Float32Array[], sampleRate: number): number {
  const length = channels[0].length;
  const re = new Float64Array(FRAME);
  const im = new Float64Array(FRAME);
  let weighted = 0;
  let energy = 0;

  for (const start of frameStarts(length)) {
    for (let i = 0; i < FRAME; i++) {
      const index = start + i;
      let sample = 0;
      if (index < length) {
        for (const channel of channels) sample += channel[index];
        sample /= channels.length;
      }
      re[i] = sample * HANN[i];
      im[i] = 0;
    }
    fft(re, im);
    const frame = frameCentroid(re, im, sampleRate);
    weighted += frame.centroid * frame.energy;
    energy += frame.energy;
  }

  return energy === 0 ? 0 : weighted / energy;
}

function frameStarts(length: number): number[] {
  if (length <= FRAME) return [0];
  const starts = [];
  for (let start = 0; start + FRAME <= length; start += HOP) starts.push(start);
  const tail = length - FRAME;
  if (starts[starts.length - 1] !== tail) starts.push(tail);
  return starts;
}

function frameCentroid(re: Float64Array, im: Float64Array, sampleRate: number): { centroid: number; energy: number } {
  const bins = FRAME / 2;
  const hz = sampleRate / FRAME;
  let energy = 0;
  let moment = 0;
  for (let bin = 0; bin < bins; bin++) {
    const magnitude = Math.hypot(re[bin], im[bin]);
    energy += magnitude;
    moment += bin * hz * magnitude;
  }
  return { centroid: energy === 0 ? 0 : moment / energy, energy };
}

function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const reSwap = re[i];
      re[i] = re[j];
      re[j] = reSwap;
      const imSwap = im[i];
      im[i] = im[j];
      im[j] = imSwap;
    }
  }

  for (let size = 2; size <= n; size <<= 1) {
    const angle = (-2 * Math.PI) / size;
    const stepRe = Math.cos(angle);
    const stepIm = Math.sin(angle);
    for (let offset = 0; offset < n; offset += size) {
      let twiddleRe = 1;
      let twiddleIm = 0;
      const half = size >> 1;
      for (let k = 0; k < half; k++) {
        const even = offset + k;
        const odd = even + half;
        const oddRe = re[odd] * twiddleRe - im[odd] * twiddleIm;
        const oddIm = re[odd] * twiddleIm + im[odd] * twiddleRe;
        re[odd] = re[even] - oddRe;
        im[odd] = im[even] - oddIm;
        re[even] += oddRe;
        im[even] += oddIm;
        const nextRe = twiddleRe * stepRe - twiddleIm * stepIm;
        twiddleIm = twiddleRe * stepIm + twiddleIm * stepRe;
        twiddleRe = nextRe;
      }
    }
  }
}

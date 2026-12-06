import type { ImageSource } from "audiora";
import type { AnalyzeResult, Multimodal, Soundscape } from "audiora/ai";

type Reader = Multimodal & {
  play(soundscape?: Soundscape): Promise<void>;
  toAudioBuffer(options?: { duration?: number }): Promise<AudioBuffer>;
};

const MEASURE_SECONDS = 2;

export class MultimodalPanel {
  private readonly output: HTMLElement;
  private readonly explore: HTMLElement;
  private readonly buttons: HTMLButtonElement[];
  private readonly guide: HTMLInputElement;
  private busy = false;

  constructor(
    private readonly audiora: Reader,
    private readonly image: () => ImageSource,
    private readonly onApplied: (soundscape: Soundscape) => void,
  ) {
    this.output = document.getElementById("reading") as HTMLElement;
    this.explore = document.getElementById("explore_row") as HTMLElement;
    this.guide = document.getElementById("guide_input") as HTMLInputElement;
    this.buttons = [
      "describe_btn",
      "soundify_btn",
      "interpret_btn",
      "explore_btn",
      "measure_btn",
    ].map((id) => document.getElementById(id) as HTMLButtonElement);
  }

  public bind(): void {
    this.buttons[0].addEventListener("click", () => {
      void this.run(() => this.describe());
    });
    this.buttons[1].addEventListener("click", () => {
      void this.run(() => this.soundify());
    });
    this.buttons[2].addEventListener("click", () => {
      void this.run(() => this.interpret());
    });
    this.buttons[3].addEventListener("click", () => {
      void this.run(() => this.exploreImage());
    });
    this.buttons[4].addEventListener("click", () => {
      void this.run(() => this.measure());
    });
    document.getElementById("text_form")!.addEventListener("submit", (event) => {
      event.preventDefault();
      void this.run(() => this.mapText());
    });
  }

  private async describe(): Promise<void> {
    this.clearExplore();
    const result = await this.audiora.describe(this.image());
    this.show(result);
  }

  private async soundify(): Promise<void> {
    this.clearExplore();
    const result = await this.audiora.soundify(this.image());
    this.show(result);
    await this.play(result.soundscape);
  }

  private async interpret(): Promise<void> {
    this.clearExplore();
    const result = await this.audiora.interpret(this.image());
    this.show(result);
    await this.play(result.soundscape);
  }

  private async exploreImage(): Promise<void> {
    const result = await this.audiora.explore(this.image());
    this.show(result);
    this.renderExplore(result.soundscapes ?? []);
  }

  private async mapText(): Promise<void> {
    const text = this.guide.value.trim();
    if (!text) throw new Error("text-mapping requires text.");
    this.clearExplore();
    const result = await this.audiora.analyze({ text, tasks: ["text-mapping"] });
    this.show(result);
    await this.play(result.soundscape);
  }

  private async measure(): Promise<void> {
    this.clearExplore();
    const buffer = await this.audiora.toAudioBuffer({ duration: MEASURE_SECONDS });
    const result = await this.audiora.analyze({ buffer, tasks: ["audio-intelligence"] });
    this.show(result);
  }

  private async play(soundscape: Soundscape | undefined): Promise<void> {
    if (!soundscape) return;
    try {
      await this.audiora.play(soundscape);
    } finally {
      this.onApplied(soundscape);
    }
  }

  private renderExplore(soundscapes: Soundscape[]): void {
    this.explore.replaceChildren();
    this.explore.hidden = soundscapes.length === 0;
    for (const soundscape of soundscapes) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "preset";
      button.textContent = soundscape.label;
      button.addEventListener("click", () => {
        void this.run(async () => {
          this.clearExploreActive();
          button.classList.add("active");
          this.show({ soundscape });
          await this.play(soundscape);
        });
      });
      this.explore.appendChild(button);
    }
  }

  private clearExplore(): void {
    this.explore.replaceChildren();
    this.explore.hidden = true;
  }

  private clearExploreActive(): void {
    this.explore.querySelectorAll(".preset").forEach((button) => button.classList.remove("active"));
  }

  private show(result: AnalyzeResult): void {
    const lines: string[] = [];
    if (result.description) lines.push(result.description);
    if (result.color) {
      const average = result.color.average;
      lines.push(
        `Color hue ${Math.round(average.h)}, saturation ${average.s.toFixed(2)}, lightness ${Math.round(average.l)}.`,
      );
    }
    if (result.soundscape) {
      lines.push(
        result.soundscape.label === "current"
          ? "Kept the current preset."
          : `Soundscape ${result.soundscape.label}.`,
      );
    }
    if (result.semantic) {
      const tags = result.semantic.tags.join(", ");
      lines.push(tags ? `${result.semantic.mood}: ${tags}` : result.semantic.mood);
    }
    if (result.audio) lines.push(result.audio.summary);
    if (result.soundscapes) lines.push(`${result.soundscapes.length} variations.`);
    this.output.textContent = lines.join("\n");
  }

  private async run(task: () => Promise<void>): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.setDisabled(true);
    try {
      await task();
    } catch (error) {
      this.output.textContent = error instanceof Error ? error.message : "Reading failed.";
    } finally {
      this.busy = false;
      this.setDisabled(false);
    }
  }

  private setDisabled(disabled: boolean): void {
    for (const button of this.buttons) button.disabled = disabled;
    this.guide.disabled = disabled;
    const submit = document.querySelector("#text_form button");
    if (submit instanceof HTMLButtonElement) submit.disabled = disabled;
  }
}

<h1>
  <p align="center">
    <img src="https://raw.githubusercontent.com/whosramoss/audiora/main/www/assets/android-chrome-512x512.png" alt="logo" width="128">
    <br>audiora
  </p>
</h1>

<p align="center">
  Picture-driven synthesis for the web. Maps color and light into pitch, timing, and texture through scanning and musical rules.
  <br /> <br />
  <a href="#how-to-install">Install</a>
  ·
  <a href="#usage">Usage</a>
  ·
  <a href="#multimodal">Multimodal</a>
  ·
  <a href="https://github.com/whosramoss/audiora/blob/main/docs/API.md">API</a>
</p>

## How to install

```bash
npm install audiora
```

## Usage

Minimal HTML shell for live playback (two canvases + a play gesture):

```html
<canvas id="map_canvas" width="640" height="360"></canvas>
<canvas id="wave_canvas" width="640" height="80"></canvas>
<button id="play">Play</button>

<script type="module">
  import { Audiora, PRESETS } from "audiora";

  const audiora = new Audiora({
    waveCanvas: document.getElementById("wave_canvas"),
    mapCanvas: document.getElementById("map_canvas"),
  });

  await audiora.loadImage("/photo.jpg");
  audiora.applyParams(PRESETS.Haze, { tween: false });

  audiora.addEventListener("start", () => {
    document.getElementById("play").textContent = "Stop";
  });
  audiora.addEventListener("error", (e) => {
    console.error(e.detail.context, e.detail.error);
  });

  document.getElementById("play").onclick = () => audiora.play();

  // offline WAV — no play() needed; renders via OfflineAudioContext
  const blob = await audiora.toBlob({ params: PRESETS.Bite, duration: 12 });
</script>
```

See the **[API reference](https://github.com/whosramoss/audiora/blob/main/docs/API.md)** for constructors, params, presets, scan modes, and TypeScript types.

## Multimodal

Optional. Sound still comes from the synthesizer. Without `mode` and without `providers`, `new Audiora()` is the instrument above, and `play()` still scans the current grid.

```html
<script type="module">
  import { Audiora } from "audiora";

  const audiora = new Audiora({
    mode: "multimodal",
    providers: {
      vision: "gemini",
      audio: "browser",
      embeddings: "local",
    },
  });

  const result = await audiora.analyze({
    image: "/photo.jpg",
    tasks: ["description", "color-analysis", "sound-mapping"],
  });

  await audiora.play(result.soundscape);
</script>
```

`import { withMultimodal, registerProvider } from "audiora/ai"` exposes the same surface. The main entry does not reexport those functions. `audio` stays `"browser"`. Gemini, OpenAI, Anthropic, and Ollama run only when that provider is selected and its env var is set (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `OLLAMA_HOST`). With no key, color, mapping, and explore stay local.

From the browser, a built-in provider also needs `providers.browserAccess: true`. That sends the API key from the page. A string image passed to a provider must be `https`, `blob`, or `http` on localhost.

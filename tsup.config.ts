import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts", "src/ai/index.ts"],
  format: ["esm", "cjs"],
  dts: true,
  sourcemap: true,
  minify: true,
  clean: true,
  target: "es2020",
  platform: "browser",
  treeshake: true,
  splitting: false,
  external: [],
});

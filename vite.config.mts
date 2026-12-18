import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [vue()],
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
  build: {
    outDir: "dist/webview",
    license: { fileName: "licencias-de-terceros.md" },
    emptyOutDir: true,
    lib: {
      entry: "src/presentation/webview/main.ts",
      name: "PokeHabitatWebview",
      formats: ["iife"],
      fileName: () => "app.js",
      cssFileName: "app",
    },
  },
});

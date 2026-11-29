import path from "path";
import { rm } from "node:fs/promises";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function omitSourceOnlyPublicFiles() {
  const expectedOutputDir = path.resolve(__dirname, "dist");

  return {
    name: "omit-source-only-public-files",
    apply: "build" as const,
    async writeBundle(outputOptions: { dir?: string }) {
      const outputDir = path.resolve(outputOptions.dir ?? expectedOutputDir);
      if (outputDir !== expectedOutputDir) {
        throw new Error(`refusing to clean an unexpected build output: ${outputDir}`);
      }
      await rm(path.join(outputDir, "src"), { recursive: true, force: true });
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss(), omitSourceOnlyPublicFiles()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5174,
    strictPort: true,
  },
  build: {
    rollupOptions: {
      input: {
        popup: path.resolve(__dirname, "popup.html"),
        licenses: path.resolve(__dirname, "licenses.html"),
        noteFolders: path.resolve(__dirname, "note-folders.html"),
        background: path.resolve(__dirname, "src/background.ts"),
        youtube: path.resolve(__dirname, "src/plugins/youtube/content-script.ts"),
      },
      output: {
        entryFileNames: (chunkInfo) => {
          if (chunkInfo.name === "background") {
            return "background.js";
          }
          if (chunkInfo.name === "youtube") {
            return "content-scripts/youtube.js";
          }
          return "assets/[name]-[hash].js";
        },
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash].[ext]",
      },
    },
  },
});

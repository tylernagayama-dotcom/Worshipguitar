import { alphaTab } from "@coderline/alphatab-vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { privateSongs } from "./scripts/private-songs.mjs";

export default defineConfig({
  plugins: [react(), alphaTab(), privateSongs()],
  test: { include: ["src/**/*.test.ts", "scripts/**/*.test.mjs"] },
});

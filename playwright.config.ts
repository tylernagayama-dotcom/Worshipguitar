import { defineConfig } from "@playwright/test";

// Tests run against the production build, the same files a visitor would get.
export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  fullyParallel: true,
  use: { baseURL: "http://localhost:4173", trace: "off" },
  projects: [
    { name: "laptop", use: { viewport: { width: 1200, height: 860 } } },
    { name: "phone", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: "npm run build && npm run preview -- --port 4173 --strictPort",
    url: "http://localhost:4173",
    timeout: 120_000,
  },
});

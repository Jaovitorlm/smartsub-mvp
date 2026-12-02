import { defineConfig, devices } from "@playwright/test";

/**
 * Testes ponta a ponta (sistema): navegador real + Next.js + Supabase.
 * - projeto "e2e": roda no CI a cada push.
 * - projeto "demo": mesmo fluxo, mais devagar e gravando vídeo — gera o vídeo de apresentação do MVP.
 */
const baseURL = process.env.E2E_BASE_URL || "http://localhost:3000";
const celular = { ...devices["Pixel 7"], locale: "pt-BR", timezoneId: "America/Sao_Paulo" };

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "e2e", testIgnore: /demo\.spec\.ts/, use: celular },
    {
      name: "demo",
      testMatch: /demo\.spec\.ts/,
      use: { ...celular, viewport: { width: 412, height: 860 }, video: { mode: "on", size: { width: 412, height: 860 } }, launchOptions: { slowMo: 350 } },
      outputDir: "demo-video",
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: "npm run start", url: baseURL, reuseExistingServer: true, timeout: 120_000 },
});

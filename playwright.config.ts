import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";
import { chromium } from "playwright";

const port = 4173;
const origin = `http://127.0.0.1:${port}`;

function bundledChromium() {
  try {
    const executable = chromium.executablePath();
    return executable !== "" && existsSync(executable);
  } catch {
    return false;
  }
}

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  workers: 1,
  use: {
    baseURL: origin,
    ...(bundledChromium() ? {} : { channel: "chrome" as const }),
  },
  webServer: {
    command: "node server/src/index.ts",
    url: `${origin}/host`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: { PORT: String(port) },
  },
});

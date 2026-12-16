import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { chromium } from "playwright";

const require = createRequire(import.meta.url);
const cli = path.join(path.dirname(require.resolve("playwright/package.json")), "cli.js");

function bundledChromium() {
  try {
    const executable = chromium.executablePath();
    return executable !== "" && existsSync(executable);
  } catch {
    return false;
  }
}

function systemChrome() {
  const candidates =
    process.platform === "win32"
      ? [
          "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
          "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
        ]
      : ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/opt/google/chrome/chrome"];
  if (candidates.some((candidate) => existsSync(candidate))) {
    return true;
  }
  const lookup = process.platform === "win32" ? "where" : "which";
  return spawnSync(lookup, ["google-chrome"], { stdio: "ignore" }).status === 0;
}

function run(args) {
  const result = spawnSync(process.execPath, [cli, ...args], { stdio: "inherit" });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

if (!bundledChromium() && !systemChrome()) {
  run(["install", "chromium"]);
}

if (process.platform === "linux" && bundledChromium()) {
  run(["install-deps", "chromium"]);
}

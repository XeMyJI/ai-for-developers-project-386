import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.ts";
import { createStore, seed } from "./store.ts";

const MORNING = "2026-03-31T05:00:00.000Z";
const SLOT = "2026-03-31T06:00:00.000Z";
const interfaceDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../web/dist");

function calendarApp() {
  assert.equal(
    existsSync(path.join(interfaceDir, "index.html")),
    true,
    "Соберите интерфейс, чтобы процесс мог отдать страницы календаря.",
  );
  const now = new Date(MORNING);
  const store = createStore(() => now);
  seed(store);
  return createApp(store, interfaceDir);
}

function assetPaths(html: string) {
  return [...html.matchAll(/\s(?:src|href)="(\/[^"]+)"/g)].map((match) => match[1]);
}

async function documentAndScripts(app: ReturnType<typeof createApp>, urlPath: string) {
  const page = await app.request(urlPath);
  const html = await page.text();
  const scripts: string[] = [];
  for (const assetPath of assetPaths(html)) {
    if (!assetPath.endsWith(".js")) {
      continue;
    }
    const asset = await app.request(assetPath);
    assert.equal(asset.status, 200);
    scripts.push(await asset.text());
  }
  return {
    status: page.status,
    contentType: page.headers.get("content-type") ?? "",
    html,
    scripts,
  };
}

async function servedText(app: ReturnType<typeof createApp>, urlPath: string) {
  const page = await documentAndScripts(app, urlPath);
  const assets: string[] = [];
  for (const assetPath of assetPaths(page.html)) {
    const asset = await app.request(assetPath);
    assert.equal(asset.status, 200);
    assets.push(await asset.text());
  }
  return [page.html, ...assets].join("\n");
}

describe("собранный календарь", () => {
  it("отдаёт главную со способом записаться", async () => {
    const app = calendarApp();
    const page = await documentAndScripts(app, "/");

    assert.equal(page.status, 200);
    assert.match(page.contentType, /text\/html/);
    const visible = [page.html, ...page.scripts].join("\n");
    assert.match(visible, /Записаться/);
    assert.match(visible, /\/book/);
  });

  it("создаёт запись на том же процессе", async () => {
    const app = calendarApp();
    const created = await app.request("/bookings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ meetingTypeId: "mt_1", start: SLOT, note: "Созвон" }),
    });
    assert.equal(created.status, 201);
    const booking = (await created.json()) as {
      id: string;
      meetingTypeId: string;
      start: string;
      note?: string;
    };
    assert.equal(booking.meetingTypeId, "mt_1");
    assert.equal(booking.start, SLOT);
    assert.equal(booking.note, "Созвон");

    const listed = (await (await app.request("/bookings")).json()) as Array<{ id: string }>;
    assert.equal(
      listed.some((item) => item.id === booking.id),
      true,
    );
  });

  it("по прямой ссылке отдаёт документ календаря и не подменяет API", async () => {
    const app = calendarApp();
    const home = await app.request("/");
    const homeHtml = await home.text();

    for (const urlPath of ["/book", "/book/mt_1", "/admin"]) {
      const response = await app.request(urlPath);
      assert.equal(response.status, 200);
      assert.match(response.headers.get("content-type") ?? "", /text\/html/);
      assert.equal(await response.text(), homeHtml);
    }

    const host = await app.request("/host");
    assert.match(host.headers.get("content-type") ?? "", /json/);
    assert.deepEqual(await host.json(), {
      name: "Tota",
      description: "Принимает записи на звонок",
    });

    const meetingTypes = await app.request("/meeting-types");
    assert.match(meetingTypes.headers.get("content-type") ?? "", /json/);
    assert.equal((await meetingTypes.text()).startsWith("["), true);
  });

  it("не отдаёт адрес localhost в страницах и скриптах", async () => {
    const app = calendarApp();
    const served = await servedText(app, "/");
    assert.equal(served.includes("http://localhost:3000"), false);
  });
});

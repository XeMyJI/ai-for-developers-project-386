import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { createApp } from "./app.ts";
import { createStore, seed } from "./store.ts";

const store = createStore();
seed(store);
const app = createApp(store);

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../web/dist");
if (existsSync(dist)) {
  app.use("*", serveStatic({ root: dist }));
  app.get("*", serveStatic({ path: path.join(dist, "index.html") }));
}

const port = Number(process.env.PORT ?? 3000);
serve({ fetch: app.fetch, port }, () => {
  console.log(`Календарь слушает http://localhost:${port}`);
});

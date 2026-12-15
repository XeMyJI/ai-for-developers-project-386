import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { createStore, seed } from "./store.ts";

const store = createStore();
seed(store);
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../web/dist");
const app = createApp(store, existsSync(dist) ? dist : undefined);

const port = Number(process.env.PORT ?? 3000);
serve({ fetch: app.fetch, hostname: "0.0.0.0", port }, () => {
  console.log(`Календарь слушает http://localhost:${port}`);
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { serve, type ServerType } from "@hono/node-server";
import { createApp } from "./app.ts";
import { createStore, seed } from "./store.ts";

function closeServer(server: ServerType) {
  return new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

describe("запуск приложения", () => {
  it("поднимает сервер и отдаёт владельца", async () => {
    const store = createStore();
    seed(store);
    const app = createApp(store);
    const started = await new Promise<{ server: ServerType; port: number }>((resolve, reject) => {
      const server = serve({ fetch: app.fetch, hostname: "127.0.0.1", port: 0 }, (info) => {
        resolve({ server, port: info.port });
      });
      server.on("error", reject);
    });

    try {
      const response = await fetch(`http://127.0.0.1:${started.port}/host`);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {
        name: "Tota",
        description: "Принимает записи на звонок",
      });
    } finally {
      await closeServer(started.server);
    }
  });
});

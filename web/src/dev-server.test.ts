import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { createServer, type ViteDevServer } from "vite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function freePort() {
  return new Promise<number>((resolve, reject) => {
    const probe = net.createServer();
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      if (address === null || typeof address === "string") {
        reject(new Error("Свободный порт не получен."));
        return;
      }
      const { port } = address;
      probe.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
}

function stop(child: ChildProcess) {
  return new Promise<void>((resolve) => {
    if (child.exitCode !== null) {
      resolve();
      return;
    }
    child.once("exit", () => resolve());
    if (process.platform === "win32" && child.pid !== undefined) {
      spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
      return;
    }
    child.kill();
  });
}

async function waitForCalendar(port: number, output: string[]) {
  const deadline = Date.now() + 20000;
  let lastError = "нет ответа";
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/host`);
      if (response.status === 200) {
        return;
      }
      lastError = `статус ${response.status}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Процесс календаря не поднялся: ${lastError}\n${output.join("")}`);
}

describe("локальный интерфейс", () => {
  it("пересылает пути API процессу календаря", async () => {
    const port = await freePort();
    const calendar = spawn(process.execPath, ["src/index.ts"], {
      cwd: path.join(root, "server"),
      env: { ...process.env, PORT: String(port) },
    });
    let vite: ViteDevServer | undefined;
    const output: string[] = [];
    const onData = (chunk: Buffer) => {
      output.push(chunk.toString());
    };
    calendar.stdout?.on("data", onData);
    calendar.stderr?.on("data", onData);

    try {
      await waitForCalendar(port, output);

      process.env.CALENDAR_API_ORIGIN = `http://127.0.0.1:${port}`;
      vite = await createServer({
        configFile: path.join(root, "web/vite.config.ts"),
        server: { host: "127.0.0.1", port: 0 },
      });
      await vite.listen();

      const origin = `http://127.0.0.1:${vite.config.server.port}`;
      const response = await fetch(`${origin}/host`);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {
        name: "Tota",
        description: "Принимает записи на звонок",
      });

      const schedule = (await (await fetch(`${origin}/schedule`)).json()) as { timeZone: string };
      assert.equal(schedule.timeZone, "Europe/Moscow");
      assert.equal((await fetch(`${origin}/meeting-types`)).status, 200);
      assert.equal((await fetch(`${origin}/bookings`)).status, 200);
    } finally {
      await vite?.close();
      await stop(calendar);
    }
  });
});

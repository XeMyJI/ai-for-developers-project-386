import path from "node:path";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { cors } from "hono/cors";
import type { Store } from "./store.ts";

function problem(
  status: 400 | 404 | 409,
  message: string,
  code: "bad_request" | "not_found" | "conflict",
) {
  return { status, body: { code, message } };
}

async function readJson(c: { req: { json: () => Promise<unknown> } }) {
  try {
    const value = await c.req.json();
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      return {
        ok: false as const,
        ...problem(400, "Тело запроса должно быть JSON-объектом.", "bad_request"),
      };
    }
    return { ok: true as const, value: value as Record<string, unknown> };
  } catch {
    return { ok: false as const, ...problem(400, "Тело запроса должно быть JSON.", "bad_request") };
  }
}

export function createApp(store: Store, interfaceDir?: string) {
  const app = new Hono();
  app.use("*", cors());

  app.get("/host", (c) => c.json(store.getHost()));

  app.get("/schedule", (c) => c.json(store.getSchedule()));

  app.get("/meeting-types", (c) => c.json(store.listMeetingTypes()));

  app.post("/meeting-types", async (c) => {
    const body = await readJson(c);
    if (!body.ok) {
      return c.json(body.body, body.status);
    }
    const result = store.createMeetingType({
      name: body.value.name,
      description: body.value.description,
      durationMinutes: body.value.durationMinutes,
    });
    if (!result.ok) {
      return c.json(result.error, result.status);
    }
    return c.json(result.value, 201);
  });

  app.get("/meeting-types/:meetingTypeId/slots", (c) => {
    const date = c.req.query("date");
    if (!date) {
      return c.json({ code: "bad_request", message: "Укажите параметр date." }, 400);
    }
    const result = store.getSlots(c.req.param("meetingTypeId"), date);
    if (!result.ok) {
      return c.json(result.error, result.status);
    }
    return c.json(result.value);
  });

  app.get("/meeting-types/:meetingTypeId", (c) => {
    const meetingType = store.getMeetingType(c.req.param("meetingTypeId"));
    if (!meetingType) {
      return c.json({ code: "not_found", message: "Тип встречи не найден." }, 404);
    }
    return c.json(meetingType);
  });

  app.get("/bookings", (c) => c.json(store.listBookings()));

  app.post("/bookings", async (c) => {
    const body = await readJson(c);
    if (!body.ok) {
      return c.json(body.body, body.status);
    }
    const result = store.createBooking({
      meetingTypeId: body.value.meetingTypeId,
      start: body.value.start,
      note: body.value.note,
    });
    if (!result.ok) {
      return c.json(result.error, result.status);
    }
    return c.json(result.value, 201);
  });

  if (interfaceDir) {
    app.use(
      "*",
      serveStatic({
        root: interfaceDir,
        rewriteRequestPath: (requestPath) => requestPath.replace(/^\/+/, ""),
      }),
    );
    app.get("*", serveStatic({ path: path.join(interfaceDir, "index.html") }));
  }

  return app;
}

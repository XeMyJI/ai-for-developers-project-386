import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createApp } from "./app.ts";
import { createStore } from "./store.ts";

const MORNING = "2026-03-31T05:00:00.000Z";

function setup(now = MORNING) {
  let current = new Date(now);
  const store = createStore(() => current);
  const app = createApp(store);
  return {
    app,
    store,
    setNow(iso: string) {
      current = new Date(iso);
    },
  };
}

async function bodyOf(response: Response) {
  return (await response.json()) as Record<string, unknown>;
}

describe("контракт календаря", () => {
  it("отдаёт владельца и окно расписания", async () => {
    const { app } = setup();
    const host = await bodyOf(await app.request("/host"));
    assert.deepEqual(host, { name: "Tota", description: "Принимает записи на звонок" });

    const schedule = await bodyOf(await app.request("/schedule"));
    assert.equal(schedule.timeZone, "Europe/Moscow");
    assert.equal(schedule.startStepMinutes, 15);
    assert.equal(schedule.workdayStart, "09:00");
    assert.equal(schedule.workdayEnd, "18:00");
    assert.equal(schedule.windowDays, 14);
    assert.equal(schedule.windowStart, "2026-03-31");
    assert.equal(schedule.windowEnd, "2026-04-13");
  });

  it("создаёт тип встречи и отклоняет неверную длительность", async () => {
    const { app } = setup();
    const created = await app.request("/meeting-types", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "  Встреча 15 минут  ",
        description: "Короткий слот",
        durationMinutes: 15,
      }),
    });
    assert.equal(created.status, 201);
    const meetingType = await bodyOf(created);
    assert.equal(meetingType.name, "Встреча 15 минут");
    assert.equal(meetingType.durationMinutes, 15);

    const listed = (await bodyOf(await app.request("/meeting-types"))) as unknown as unknown[];
    assert.equal(listed.length, 1);

    const read = await app.request(`/meeting-types/${meetingType.id}`);
    assert.equal(read.status, 200);

    const missing = await app.request("/meeting-types/missing");
    assert.equal(missing.status, 404);

    const invalid = await app.request("/meeting-types", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Странная", description: "", durationMinutes: 20 }),
    });
    assert.equal(invalid.status, 400);
  });

  it("помечает занятые слоты и не показывает уже начавшиеся", async () => {
    const { app } = setup();
    const meetingType = await bodyOf(
      await app.request("/meeting-types", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "15 минут", description: "", durationMinutes: 15 }),
      }),
    );
    const start = "2026-03-31T06:00:00.000Z";
    const booked = await app.request("/bookings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ meetingTypeId: meetingType.id, start }),
    });
    assert.equal(booked.status, 201);

    const day = await bodyOf(
      await app.request(`/meeting-types/${meetingType.id}/slots?date=2026-03-31`),
    );
    const slots = day.slots as Array<{ start: string; end: string; status: string }>;
    const taken = slots.find((slot) => slot.start === start);
    assert.equal(taken?.status, "busy");
    assert.equal(taken?.end, "2026-03-31T06:15:00.000Z");
    assert.equal(
      slots.some((slot) => slot.start < start),
      false,
    );

    const outside = await app.request(`/meeting-types/${meetingType.id}/slots?date=2026-04-14`);
    assert.equal(outside.status, 400);
  });

  it("запрещает пересечение, разрешает стык и держит одно время для всех типов", async () => {
    const { app } = setup();
    const short = await bodyOf(
      await app.request("/meeting-types", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "15", description: "", durationMinutes: 15 }),
      }),
    );
    const long = await bodyOf(
      await app.request("/meeting-types", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "30", description: "", durationMinutes: 30 }),
      }),
    );

    const first = await app.request("/bookings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        meetingTypeId: short.id,
        start: "2026-03-31T06:00:00.000Z",
        note: "  созвон  ",
      }),
    });
    assert.equal(first.status, 201);
    assert.equal((await bodyOf(first)).note, "созвон");

    const adjacent = await app.request("/bookings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ meetingTypeId: short.id, start: "2026-03-31T06:15:00.000Z" }),
    });
    assert.equal(adjacent.status, 201);

    const overlap = await app.request("/bookings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ meetingTypeId: long.id, start: "2026-03-31T06:00:00.000Z" }),
    });
    assert.equal(overlap.status, 409);

    const partial = await app.request("/bookings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ meetingTypeId: long.id, start: "2026-03-31T06:15:00.000Z" }),
    });
    assert.equal(partial.status, 409);

    const offGrid = await app.request("/bookings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ meetingTypeId: short.id, start: "2026-03-31T06:10:00.000Z" }),
    });
    assert.equal(offGrid.status, 400);

    const tooLate = await app.request("/bookings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ meetingTypeId: long.id, start: "2026-03-31T14:45:00.000Z" }),
    });
    assert.equal(tooLate.status, 400);

    const fits = await app.request("/bookings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ meetingTypeId: long.id, start: "2026-03-31T14:30:00.000Z" }),
    });
    assert.equal(fits.status, 201);
  });

  it("из двух одновременных запросов на один слот принимает только один", async () => {
    const { app } = setup();
    const meetingType = await bodyOf(
      await app.request("/meeting-types", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "15", description: "", durationMinutes: 15 }),
      }),
    );
    const request = () =>
      app.request("/bookings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ meetingTypeId: meetingType.id, start: "2026-03-31T07:00:00.000Z" }),
      });
    const [left, right] = await Promise.all([request(), request()]);
    const statuses = [left.status, right.status].sort();
    assert.deepEqual(statuses, [201, 409]);
    const bookings = (await bodyOf(await app.request("/bookings"))) as unknown as unknown[];
    assert.equal(bookings.length, 1);
  });

  it("в списке предстоящих не показывает уже закончившуюся встречу", async () => {
    const { app, setNow } = setup();
    const meetingType = await bodyOf(
      await app.request("/meeting-types", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "15", description: "", durationMinutes: 15 }),
      }),
    );
    await app.request("/bookings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ meetingTypeId: meetingType.id, start: "2026-03-31T06:00:00.000Z" }),
    });
    await app.request("/bookings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ meetingTypeId: meetingType.id, start: "2026-03-31T08:00:00.000Z" }),
    });
    setNow("2026-03-31T06:15:00.000Z");
    const upcoming = (await bodyOf(await app.request("/bookings"))) as unknown as Array<{
      start: string;
    }>;
    assert.deepEqual(
      upcoming.map((item) => item.start),
      ["2026-03-31T08:00:00.000Z"],
    );
  });
});

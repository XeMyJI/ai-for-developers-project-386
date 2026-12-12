import {
  STEP_MINUTES,
  TIME_ZONE,
  WINDOW_DAYS,
  WORKDAY_END_MINUTES,
  WORKDAY_START_MINUTES,
  atMoscow,
  intervalsOverlap,
  isProblem,
  isValidIsoDate,
  resolveSlot,
  validateDuration,
  windowFor,
  type Problem,
} from "./schedule.ts";

export type MeetingType = {
  id: string;
  name: string;
  description: string;
  durationMinutes: number;
};

export type Booking = {
  id: string;
  meetingTypeId: string;
  start: string;
  end: string;
  note?: string;
};

export type Slot = {
  start: string;
  end: string;
  status: "free" | "busy";
};

export type CreateMeetingTypeInput = {
  name: unknown;
  description: unknown;
  durationMinutes: unknown;
};

export type CreateBookingInput = {
  meetingTypeId: unknown;
  start: unknown;
  note?: unknown;
};

export type Store = ReturnType<typeof createStore>;

function text(value: unknown, maxLength: number): string | Problem {
  if (typeof value !== "string") {
    return { code: "bad_request", message: "Ожидалась строка." };
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    return { code: "bad_request", message: `Текст длиннее ${maxLength} символов.` };
  }
  return trimmed;
}

export function createStore(now: () => Date = () => new Date()) {
  const meetingTypes: MeetingType[] = [];
  const bookings: Booking[] = [];
  let meetingSeq = 1;
  let bookingSeq = 1;

  function createMeetingType(input: CreateMeetingTypeInput) {
    const name = text(input.name, 120);
    if (isProblem(name)) {
      return { ok: false as const, status: 400 as const, error: name };
    }
    if (name.length === 0) {
      return {
        ok: false as const,
        status: 400 as const,
        error: { code: "bad_request" as const, message: "Укажите название типа встречи." },
      };
    }
    const description = text(input.description, 500);
    if (isProblem(description)) {
      return { ok: false as const, status: 400 as const, error: description };
    }
    if (typeof input.durationMinutes !== "number") {
      return {
        ok: false as const,
        status: 400 as const,
        error: { code: "bad_request" as const, message: "Длительность должна быть числом." },
      };
    }
    const durationError = validateDuration(input.durationMinutes);
    if (durationError) {
      return { ok: false as const, status: 400 as const, error: durationError };
    }
    const meetingType: MeetingType = {
      id: `mt_${meetingSeq++}`,
      name,
      description,
      durationMinutes: input.durationMinutes,
    };
    meetingTypes.push(meetingType);
    return { ok: true as const, value: meetingType };
  }

  function createBooking(input: CreateBookingInput) {
    if (typeof input.meetingTypeId !== "string" || input.meetingTypeId.length === 0) {
      return {
        ok: false as const,
        status: 400 as const,
        error: { code: "bad_request" as const, message: "Укажите тип встречи." },
      };
    }
    const meetingType = meetingTypes.find((item) => item.id === input.meetingTypeId);
    if (!meetingType) {
      return {
        ok: false as const,
        status: 404 as const,
        error: { code: "not_found" as const, message: "Тип встречи не найден." },
      };
    }
    if (typeof input.start !== "string") {
      return {
        ok: false as const,
        status: 400 as const,
        error: { code: "bad_request" as const, message: "Укажите время начала." },
      };
    }
    let note: string | undefined;
    if (input.note !== undefined && input.note !== null) {
      const parsed = text(input.note, 500);
      if (isProblem(parsed)) {
        return { ok: false as const, status: 400 as const, error: parsed };
      }
      if (parsed.length > 0) {
        note = parsed;
      }
    }
    const slot = resolveSlot(input.start, meetingType.durationMinutes, now());
    if (isProblem(slot)) {
      return { ok: false as const, status: 400 as const, error: slot };
    }
    const startMs = slot.start.getTime();
    const endMs = slot.end.getTime();
    const clash = bookings.some((booking) =>
      intervalsOverlap(startMs, endMs, Date.parse(booking.start), Date.parse(booking.end)),
    );
    if (clash) {
      return {
        ok: false as const,
        status: 409 as const,
        error: { code: "conflict" as const, message: "Это время уже занято." },
      };
    }
    const booking: Booking = {
      id: `bk_${bookingSeq++}`,
      meetingTypeId: meetingType.id,
      start: slot.start.toISOString(),
      end: slot.end.toISOString(),
      ...(note ? { note } : {}),
    };
    bookings.push(booking);
    return { ok: true as const, value: booking };
  }

  return {
    getHost() {
      return { name: "Tota" as const, description: "Принимает записи на звонок" as const };
    },
    getSchedule() {
      const window = windowFor(now());
      return {
        timeZone: TIME_ZONE,
        startStepMinutes: STEP_MINUTES,
        workdayStart: "09:00",
        workdayEnd: "18:00",
        windowDays: WINDOW_DAYS,
        windowStart: window.windowStart,
        windowEnd: window.windowEnd,
      };
    },
    listMeetingTypes() {
      return meetingTypes.map((item) => ({ ...item }));
    },
    createMeetingType,
    getMeetingType(id: string) {
      return meetingTypes.find((item) => item.id === id) ?? null;
    },
    getSlots(meetingTypeId: string, date: string) {
      const meetingType = meetingTypes.find((item) => item.id === meetingTypeId);
      if (!meetingType) {
        return {
          ok: false as const,
          status: 404 as const,
          error: { code: "not_found" as const, message: "Тип встречи не найден." },
        };
      }
      if (!isValidIsoDate(date)) {
        return {
          ok: false as const,
          status: 400 as const,
          error: {
            code: "bad_request" as const,
            message: "Дата должна быть в формате ГГГГ-ММ-ДД.",
          },
        };
      }
      const window = windowFor(now());
      if (date < window.windowStart || date > window.windowEnd) {
        return {
          ok: false as const,
          status: 400 as const,
          error: { code: "bad_request" as const, message: "Дата вне окна записи в 14 дней." },
        };
      }
      const current = now().getTime();
      const slots: Slot[] = [];
      for (
        let minutes = WORKDAY_START_MINUTES;
        minutes + meetingType.durationMinutes <= WORKDAY_END_MINUTES;
        minutes += STEP_MINUTES
      ) {
        const start = atMoscow(date, minutes);
        const end = new Date(start.getTime() + meetingType.durationMinutes * 60_000);
        if (start.getTime() <= current) {
          continue;
        }
        const busy = bookings.some((booking) =>
          intervalsOverlap(
            start.getTime(),
            end.getTime(),
            Date.parse(booking.start),
            Date.parse(booking.end),
          ),
        );
        slots.push({
          start: start.toISOString(),
          end: end.toISOString(),
          status: busy ? "busy" : "free",
        });
      }
      return { ok: true as const, value: { date, slots } };
    },
    listBookings() {
      const current = now().getTime();
      return bookings
        .filter((booking) => Date.parse(booking.end) > current)
        .sort((left, right) => Date.parse(left.start) - Date.parse(right.start))
        .map((booking) => ({ ...booking }));
    },
    createBooking,
  };
}

export function seed(store: Store) {
  store.createMeetingType({
    name: "Встреча 15 минут",
    description: "Короткий тип встречи для быстрого слота.",
    durationMinutes: 15,
  });
  store.createMeetingType({
    name: "Встреча 30 минут",
    description: "Базовый тип встречи для записи.",
    durationMinutes: 30,
  });
}

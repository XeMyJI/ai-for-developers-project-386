export const TIME_ZONE = "Europe/Moscow";
export const STEP_MINUTES = 15;
export const WORKDAY_START_MINUTES = 9 * 60;
export const WORKDAY_END_MINUTES = 18 * 60;
export const WINDOW_DAYS = 14;
export const MIN_DURATION_MINUTES = 15;
export const MAX_DURATION_MINUTES = WORKDAY_END_MINUTES - WORKDAY_START_MINUTES;

export type ProblemCode = "bad_request" | "not_found" | "conflict";

export type Problem = {
  code: ProblemCode;
  message: string;
};

type MoscowParts = {
  year: string;
  month: string;
  day: string;
  hour: number;
  minute: number;
  second: number;
};

export function moscowParts(instant: Date): MoscowParts {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const map: Record<string, string> = {};
  for (const part of formatter.formatToParts(instant)) {
    if (part.type !== "literal") {
      map[part.type] = part.value;
    }
  }
  let hour = Number(map.hour);
  if (hour === 24) {
    hour = 0;
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour,
    minute: Number(map.minute),
    second: Number(map.second),
  };
}

export function moscowDate(instant: Date): string {
  const parts = moscowParts(instant);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  const nextYear = date.getUTCFullYear();
  const nextMonth = String(date.getUTCMonth() + 1).padStart(2, "0");
  const nextDay = String(date.getUTCDate()).padStart(2, "0");
  return `${nextYear}-${nextMonth}-${nextDay}`;
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

export function windowFor(now: Date): { windowStart: string; windowEnd: string } {
  const windowStart = moscowDate(now);
  return { windowStart, windowEnd: addDays(windowStart, WINDOW_DAYS - 1) };
}

export function atMoscow(date: string, minutesFromMidnight: number): Date {
  const hour = Math.floor(minutesFromMidnight / 60);
  const minute = minutesFromMidnight % 60;
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return new Date(`${date}T${hh}:${mm}:00+03:00`);
}

export function intervalsOverlap(
  start: number,
  end: number,
  otherStart: number,
  otherEnd: number,
): boolean {
  return start < otherEnd && otherStart < end;
}

export function validateDuration(durationMinutes: number): Problem | null {
  if (
    !Number.isInteger(durationMinutes) ||
    durationMinutes < MIN_DURATION_MINUTES ||
    durationMinutes > MAX_DURATION_MINUTES ||
    durationMinutes % STEP_MINUTES !== 0
  ) {
    return {
      code: "bad_request",
      message: "Длительность должна быть от 15 до 540 минут и кратна 15.",
    };
  }
  return null;
}

export function resolveSlot(
  startIso: string,
  durationMinutes: number,
  now: Date,
): { start: Date; end: Date } | Problem {
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) {
    return { code: "bad_request", message: "Время начала указано неверно." };
  }
  const parts = moscowParts(start);
  const minutes = parts.hour * 60 + parts.minute;
  if (parts.second !== 0 || start.getMilliseconds() !== 0 || minutes % STEP_MINUTES !== 0) {
    return {
      code: "bad_request",
      message: "Старт слота должен попадать на сетку в 15 минут.",
    };
  }
  if (minutes < WORKDAY_START_MINUTES || minutes + durationMinutes > WORKDAY_END_MINUTES) {
    return {
      code: "bad_request",
      message: "Слот должен целиком попадать в часы работы 09:00–18:00.",
    };
  }
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  const { windowStart, windowEnd } = windowFor(now);
  if (date < windowStart || date > windowEnd) {
    return { code: "bad_request", message: "Дата вне окна записи в 14 дней." };
  }
  if (start.getTime() <= now.getTime()) {
    return { code: "bad_request", message: "Этот слот уже начался." };
  }
  return {
    start,
    end: new Date(start.getTime() + durationMinutes * 60_000),
  };
}

export function isProblem(value: unknown): value is Problem {
  return typeof value === "object" && value !== null && "code" in value && "message" in value;
}

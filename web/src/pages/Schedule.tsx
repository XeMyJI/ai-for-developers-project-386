import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import {
  bookingsCreate,
  getHost,
  getSchedule,
  meetingTypesRead,
  meetingTypesSlots,
} from "../client/index.ts";
import type { Host, MeetingType, Schedule, Slot } from "../client/index.ts";
import { HostAvatar } from "../components/Layout.tsx";
import {
  errorMessage,
  formatDay,
  formatSlot,
  formatTimeZone,
  monthCells,
  monthTitle,
  shiftMonth,
} from "../format.ts";

const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

export function SchedulePage() {
  const { meetingTypeId = "" } = useParams();
  const [host, setHost] = useState<Host | null>(null);
  const [meetingType, setMeetingType] = useState<MeetingType | null>(null);
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [visibleMonth, setVisibleMonth] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [step, setStep] = useState<"pick" | "confirm" | "done">("pick");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([meetingTypesRead({ path: { meetingTypeId } }), getSchedule(), getHost()]).then(
      ([typeResult, scheduleResult, hostResult]) => {
        if (!active) {
          return;
        }
        if (typeResult.error || !typeResult.data) {
          setError(errorMessage(typeResult.error));
          return;
        }
        if (scheduleResult.error || !scheduleResult.data) {
          setError(errorMessage(scheduleResult.error));
          return;
        }
        setMeetingType(typeResult.data);
        setSchedule(scheduleResult.data);
        if (hostResult.data) {
          setHost(hostResult.data);
        }
        setSelectedDate(scheduleResult.data.windowStart);
        setVisibleMonth(scheduleResult.data.windowStart);
      },
    );
    return () => {
      active = false;
    };
  }, [meetingTypeId]);

  useEffect(() => {
    if (!selectedDate || !meetingTypeId) {
      return;
    }
    let active = true;
    meetingTypesSlots({ path: { meetingTypeId }, query: { date: selectedDate } }).then((result) => {
      if (!active) {
        return;
      }
      if (result.error || !result.data) {
        setSlots([]);
        setError(errorMessage(result.error));
        return;
      }
      setError("");
      setSlots(result.data.slots);
    });
    return () => {
      active = false;
    };
  }, [meetingTypeId, selectedDate, step]);

  function chooseDate(date: string) {
    setSelectedDate(date);
    setSelectedSlot(null);
    setStep("pick");
  }

  async function confirm() {
    if (!selectedSlot) {
      return;
    }
    setPending(true);
    const result = await bookingsCreate({
      body: {
        meetingTypeId,
        start: selectedSlot.start,
        ...(note.trim() ? { note: note.trim() } : {}),
      },
    });
    setPending(false);
    if (result.error || !result.data) {
      setError(errorMessage(result.error));
      return;
    }
    setStep("done");
    setError("");
  }

  if (!meetingType || !schedule) {
    return <p className="muted">{error || "Загружаем календарь…"}</p>;
  }

  const cells = monthCells(visibleMonth);
  const inWindow = (date: string) => date >= schedule.windowStart && date <= schedule.windowEnd;

  return (
    <section>
      <h1>{meetingType.name}</h1>
      <div className="schedule">
        <article className="panel details">
          <div className="host">
            <HostAvatar />
            <div>
              <strong>{host?.name ?? "Tota"}</strong>
              <span>{host?.description ?? "Принимает записи на звонок"}</span>
            </div>
          </div>
          <h2>
            {meetingType.name} <span className="badge">{meetingType.durationMinutes} мин</span>
          </h2>
          <p>{meetingType.description}</p>
          <div className="choice">
            <span>Выбранная дата</span>
            <strong>{formatDay(selectedDate)}</strong>
          </div>
          <div className="choice">
            <span>Выбранное время</span>
            <strong>
              {selectedSlot ? formatSlot(selectedSlot.start, selectedSlot.end) : "Время не выбрано"}
            </strong>
          </div>
        </article>

        <article className="panel calendar">
          <div className="calendar-head">
            <h2>Календарь</h2>
            <div>
              <button
                type="button"
                onClick={() => setVisibleMonth(shiftMonth(visibleMonth, -1))}
                aria-label="Предыдущий месяц"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => setVisibleMonth(shiftMonth(visibleMonth, 1))}
                aria-label="Следующий месяц"
              >
                ›
              </button>
            </div>
          </div>
          <p className="month">{monthTitle(visibleMonth)}</p>
          <div className="weekdays">
            {WEEKDAYS.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>
          <div className="days">
            {cells.map((date, index) =>
              date ? (
                <button
                  type="button"
                  key={date}
                  className={date === selectedDate ? "selected" : ""}
                  disabled={!inWindow(date)}
                  onClick={() => chooseDate(date)}
                >
                  {Number(date.slice(-2))}
                </button>
              ) : (
                <span key={`empty-${index}`} />
              ),
            )}
          </div>
        </article>

        <article className="panel slots">
          {step === "done" ? (
            <div className="confirm">
              <h2>Запись сохранена</h2>
              <p>
                {meetingType.name}, {formatDay(selectedDate)},{" "}
                {selectedSlot ? formatSlot(selectedSlot.start, selectedSlot.end) : ""}
              </p>
              <p className="time-zone">Часовой пояс: {formatTimeZone(schedule.timeZone)}</p>
              <Link className="button" to="/book">
                Записать ещё
              </Link>
            </div>
          ) : null}
          {step === "confirm" && selectedSlot ? (
            <div className="confirm">
              <h2>Подтверждение</h2>
              <p>
                {formatDay(selectedDate)}, {formatSlot(selectedSlot.start, selectedSlot.end)}
              </p>
              <p className="time-zone">Часовой пояс: {formatTimeZone(schedule.timeZone)}</p>
              <label>
                Заметка
                <textarea
                  value={note}
                  maxLength={500}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Необязательно"
                />
              </label>
              {error ? <p className="error">{error}</p> : null}
              <div className="actions">
                <button type="button" onClick={() => setStep("pick")}>
                  Назад
                </button>
                <button
                  className="button"
                  type="button"
                  disabled={pending}
                  onClick={() => void confirm()}
                >
                  Подтвердить
                </button>
              </div>
            </div>
          ) : null}
          {step === "pick" ? (
            <>
              <h2>Статус слотов</h2>
              <p className="time-zone">Часовой пояс: {formatTimeZone(schedule.timeZone)}</p>
              {error ? <p className="error">{error}</p> : null}
              <ul>
                {slots.map((slot) => (
                  <li key={slot.start}>
                    <button
                      type="button"
                      className={selectedSlot?.start === slot.start ? "selected" : ""}
                      disabled={slot.status === "busy"}
                      onClick={() => setSelectedSlot(slot)}
                    >
                      <span>{formatSlot(slot.start, slot.end)}</span>
                      <strong>{slot.status === "busy" ? "Занято" : "Свободно"}</strong>
                    </button>
                  </li>
                ))}
              </ul>
              {slots.length === 0 ? (
                <p className="muted">На эту дату свободных интервалов нет.</p>
              ) : null}
              <div className="actions">
                <Link to="/book">Назад</Link>
                <button
                  className="button"
                  type="button"
                  disabled={selectedSlot?.status !== "free"}
                  onClick={() => setStep("confirm")}
                >
                  Продолжить
                </button>
              </div>
            </>
          ) : null}
        </article>
      </div>
    </section>
  );
}

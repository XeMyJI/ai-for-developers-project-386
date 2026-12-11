import { useEffect, useState, type FormEvent } from "react";
import { bookingsList, meetingTypesCreate, meetingTypesList } from "../client/index.ts";
import type { Booking, MeetingType } from "../client/index.ts";
import { errorMessage, formatDay, formatSlot } from "../format.ts";

export function AdminPage() {
  const [types, setTypes] = useState<MeetingType[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState("15");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function reload() {
    const [typesResult, bookingsResult] = await Promise.all([meetingTypesList(), bookingsList()]);
    if (typesResult.error || bookingsResult.error || !typesResult.data || !bookingsResult.data) {
      setError(errorMessage(typesResult.error ?? bookingsResult.error));
      return;
    }
    setTypes(typesResult.data);
    setBookings(bookingsResult.data);
    setError("");
  }

  useEffect(() => {
    let active = true;
    Promise.all([meetingTypesList(), bookingsList()])
      .then(([typesResult, bookingsResult]) => {
        if (!active) {
          return;
        }
        if (
          typesResult.error ||
          bookingsResult.error ||
          !typesResult.data ||
          !bookingsResult.data
        ) {
          setError(errorMessage(typesResult.error ?? bookingsResult.error));
          return;
        }
        setTypes(typesResult.data);
        setBookings(bookingsResult.data);
        setError("");
      })
      .catch(() => {
        if (active) {
          setError("Не удалось загрузить админку.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    const result = await meetingTypesCreate({
      body: {
        name,
        description,
        durationMinutes: Number(duration),
      },
    });
    setPending(false);
    if (result.error || !result.data) {
      setError(errorMessage(result.error));
      return;
    }
    setName("");
    setDescription("");
    setDuration("15");
    await reload();
  }

  return (
    <section className="stack">
      <h1>Админка</h1>
      <form className="panel form" onSubmit={(event) => void onSubmit(event)}>
        <h2>Новый тип встречи</h2>
        <label>
          Название
          <input
            value={name}
            maxLength={120}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </label>
        <label>
          Описание
          <textarea
            value={description}
            maxLength={500}
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>
        <label>
          Длительность, минуты
          <input
            type="number"
            min={15}
            max={540}
            step={15}
            value={duration}
            onChange={(event) => setDuration(event.target.value)}
            required
          />
        </label>
        {error ? <p className="error">{error}</p> : null}
        <button className="button" type="submit" disabled={pending}>
          Создать
        </button>
      </form>

      <div className="admin-grid">
        <article className="panel">
          <h2>Типы встреч</h2>
          <ul className="plain">
            {types.map((meetingType) => (
              <li key={meetingType.id}>
                <strong>{meetingType.name}</strong>
                <span>{meetingType.durationMinutes} мин</span>
                <p>{meetingType.description}</p>
              </li>
            ))}
          </ul>
        </article>
        <article className="panel">
          <h2>Предстоящие записи</h2>
          {bookings.length === 0 ? <p className="muted">Пока никто не записался.</p> : null}
          <ul className="plain">
            {bookings.map((booking) => {
              const meetingType = types.find((item) => item.id === booking.meetingTypeId);
              const date = new Intl.DateTimeFormat("en-CA", {
                timeZone: "Europe/Moscow",
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
              }).format(new Date(booking.start));
              return (
                <li key={booking.id}>
                  <strong>{meetingType?.name ?? "Встреча"}</strong>
                  <span>
                    {formatDay(date)}, {formatSlot(booking.start, booking.end)}
                  </span>
                  {booking.note ? <p>{booking.note}</p> : null}
                </li>
              );
            })}
          </ul>
        </article>
      </div>
    </section>
  );
}

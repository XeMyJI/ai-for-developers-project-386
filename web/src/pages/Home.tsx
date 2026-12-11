import { Link } from "react-router";

export function HomePage() {
  return (
    <section className="hero">
      <div>
        <p className="eyebrow">Быстрая запись на звонок</p>
        <h1>Calendar</h1>
        <p className="lead">
          Забронируйте встречу за минуту: выберите тип события и удобное время.
        </p>
        <Link className="button" to="/book">
          Записаться <span aria-hidden="true">→</span>
        </Link>
      </div>
      <aside className="panel features">
        <h2>Возможности</h2>
        <ul>
          <li>Выбор типа события и удобного времени для встречи.</li>
          <li>Быстрое бронирование с подтверждением и дополнительными заметками.</li>
          <li>Управление типами встреч и просмотр предстоящих записей в админке.</li>
        </ul>
      </aside>
    </section>
  );
}

import { Link } from "react-router";

export function HomePage() {
  return (
    <section className="hero">
      <div>
        <p className="eyebrow">Быстрая запись на звонок</p>
        <h1>Calendar</h1>
        <p className="lead">
          Запишитесь на встречу за минуту: выберите тип встречи и удобное время.
        </p>
        <Link className="button" to="/book">
          Записаться <span aria-hidden="true">→</span>
        </Link>
      </div>
      <aside className="panel features">
        <h2>Возможности</h2>
        <ul>
          <li>Выбор типа встречи и удобного времени для встречи.</li>
          <li>Быстрая запись с подтверждением и заметкой.</li>
          <li>Управление типами встреч и просмотр предстоящих записей в админке.</li>
        </ul>
      </aside>
    </section>
  );
}

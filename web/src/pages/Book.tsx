import { useEffect, useState } from "react";
import { Link } from "react-router";
import { getHost, meetingTypesList } from "../client/index.ts";
import type { Host, MeetingType } from "../client/index.ts";
import { HostAvatar } from "../components/Layout.tsx";
import { errorMessage } from "../format.ts";

export function BookPage() {
  const [host, setHost] = useState<Host | null>(null);
  const [types, setTypes] = useState<MeetingType[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([getHost(), meetingTypesList()]).then(([hostResult, typesResult]) => {
      if (!active) {
        return;
      }
      if (hostResult.error || typesResult.error || !hostResult.data || !typesResult.data) {
        setError(errorMessage(hostResult.error ?? typesResult.error));
        return;
      }
      setHost(hostResult.data);
      setTypes(typesResult.data);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="stack">
      <article className="panel host-card">
        <div className="host">
          <HostAvatar />
          <div>
            <strong>{host?.name ?? "Tota"}</strong>
            <span>{host?.description ?? "Принимает записи на звонок"}</span>
          </div>
        </div>
        <h1>Выберите тип встречи</h1>
        <p className="muted">
          Нажмите на карточку, чтобы открыть календарь и выбрать удобный слот.
        </p>
      </article>
      {error ? <p className="error">{error}</p> : null}
      <div className="type-grid">
        {types.map((meetingType) => (
          <Link className="panel type-card" key={meetingType.id} to={`/book/${meetingType.id}`}>
            <div>
              <h2>{meetingType.name}</h2>
              <p>{meetingType.description}</p>
            </div>
            <span className="badge">{meetingType.durationMinutes} мин</span>
          </Link>
        ))}
      </div>
      {types.length === 0 && !error ? (
        <p className="muted">Типов встреч пока нет. Их можно создать в админке.</p>
      ) : null}
    </section>
  );
}

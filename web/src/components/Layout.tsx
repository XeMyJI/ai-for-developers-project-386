import { NavLink, Outlet } from "react-router";

export function HostAvatar() {
  return (
    <svg className="avatar" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="32" fill="#0d0f14" />
      <circle cx="32" cy="24" r="11" fill="#f3c3a4" />
      <path d="M16 52c2-10 10-16 16-16s14 6 16 16" fill="#2fcd5f" />
      <circle cx="28" cy="23" r="1.4" fill="#243044" />
      <circle cx="36" cy="23" r="1.4" fill="#243044" />
    </svg>
  );
}

export function Layout() {
  return (
    <div className="app">
      <header className="topbar">
        <NavLink className="brand" to="/">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <defs>
                <linearGradient id="brand-gradient" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#e1ff00" />
                  <stop offset="0.5" stopColor="#2fcd5f" />
                  <stop offset="1" stopColor="#00b5ec" />
                </linearGradient>
              </defs>
              <rect
                x="3"
                y="5"
                width="18"
                height="16"
                rx="2"
                fill="none"
                stroke="url(#brand-gradient)"
                strokeWidth="1.8"
              />
              <path
                d="M3 9h18M8 3v4M16 3v4"
                fill="none"
                stroke="url(#brand-gradient)"
                strokeWidth="1.8"
              />
            </svg>
          </span>
          Calendar
        </NavLink>
        <nav className="nav">
          <NavLink to="/book">Записаться</NavLink>
          <NavLink to="/admin">Админка</NavLink>
        </nav>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}

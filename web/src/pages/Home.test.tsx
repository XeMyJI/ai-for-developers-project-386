import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { AppRoutes } from "../App.tsx";

describe("главная страница", () => {
  it("открывается и ведёт на страницу записи", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    assert.match(html, /<h1>Calendar<\/h1>/);
    assert.match(html, /<a [^>]*href="\/book"[^>]*>[\s\S]*?Записаться/);
  });
});

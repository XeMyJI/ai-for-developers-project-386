# Календарь звонков

## Команды

- `mise run dev` — API на http://localhost:3000 и интерфейс на http://localhost:5173
- `mise run test` — контрактные тесты и сквозной браузерный сценарий
- `mise run lint` — oxlint и проверка форматирования oxfmt
- `mise run check` — все проверки, включая повторную генерацию и сверку OpenAPI и SDK. GitHub Actions на каждый push вызывает эту же команду
- `mise run setup` — поставить git-хуки hk

Перед завершением изменений `mise run check` должен завершаться без ошибок.

## Устройство

- `spec/` — контракт TypeSpec. Сборка пишет `openapi/openapi.yaml`
- `server/` — API на Hono. Данные живут в памяти процесса
- `web/` — Vite, React и TypeScript. `web/src/client` генерируется командой `npm run generate`, этот каталог руками не правят
- `.github/workflows/hexlet-check.yml` не менять и не переименовывать

## Коммиты

Сообщения в формате [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/): `type(scope): subject`.

Типы: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `ci`. Проверку делает commitlint в хуке `commit-msg`. Правило линтера не отключают, чтобы провести изменение: исключение узкое, с причиной и решением человека.

Коммит, который делает тикет, называет номер в теле: `Fixes #<номер>`, если тикет этим коммитом закрыт, и `Refs #<номер>`, если закрыта только часть. Связь уже опубликованного коммита записывают комментарием в тикете.

## Agent skills

### Issue tracker

Задачи живут в GitHub Issues репозитория XeMyJI/ai-for-developers-project-386. See `docs/agents/issue-tracker.md`.

### Triage labels

Пять меток по умолчанию: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Один контекст (single-context): `GLOSSARY.md` и `docs/adr/` в корне репозитория. See `docs/agents/domain.md`.

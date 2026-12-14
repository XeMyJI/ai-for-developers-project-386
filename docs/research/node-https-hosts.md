# Какие площадки поднимают один процесс Node и дают HTTPS без базы

Дата сверки с документацией площадок: 14 декабря 2026. Источники — только их собственные страницы.

Вопрос: какая площадка официально запускает один процесс Node.js, выдаёт ему HTTPS-адрес и не требует свою базу. Один и тот же процесс на этом адресе отдаёт и интерфейс, и API. Для каждой площадки ниже записано, когда процесс засыпает или теряет память.

Ответ: так умеют Render, Fly.io и Railway. База у каждой из них — отдельная необязательная услуга. Один адрес получается из одного сервиса и одного порта: процесс сам отдаёт на этом порту и страницы, и API. Память процесса при этом не переживает остановку. Исключение — снимок Fly при `suspend`, и только пока площадка реально поднимает машину из этого снимка.

## Render

Один [Web Service](https://render.com/docs/web-services) собирается из репозитория и запускается одной start command. Для Node.js в той же инструкции пример команды — `npm start`. Сервис слушает один публичный HTTP-порт: Render пересылает входящий трафик только на него. Публичный адрес — поддомен `onrender.com` плюс свои домены. Балансировщик завершает TLS и отдаёт процессу обычный HTTP; запрос по HTTP сначала перенаправляется на HTTPS. У web service есть управляемые TLS-сертификаты.

База не нужна, чтобы такой сервис получить. [Web services, Postgres и Key Value](https://render.com/docs/free) создаются отдельно. [FAQ](https://render.com/docs/faq) советует раскладывать отдельный фронтенд, отдельный API и хранилище по разным сервисам. Для одного процесса интерфейс и API остаются внутри одного web service и одного порта, без второго сервиса и без Postgres.

Бесплатный web service — это один инстанс: масштабирование дальше одного инстанса на бесплатном плане недоступно ([Deploy for Free](https://render.com/docs/free)). У плана `free` 0,1 CPU и 512 МБ RAM ([Compute Plans](https://render.com/docs/compute-plans)).

Когда процесс останавливается и память пропадает:

- После 15 минут без входящего трафика, включая HTTP и сообщения уже открытых WebSocket, бесплатный web service засыпает. Следующий HTTP-запрос или новое WebSocket-соединение поднимает его примерно за минуту, и браузер в это время видит страницу загрузки ([Deploy for Free](https://render.com/docs/free), [FAQ](https://render.com/docs/faq)). Пока инстанс спит, процесс не выполняется, поэтому данные только в его памяти не сохраняются. Render отдельно пишет, что при засыпании пропадают изменения локальной файловой системы.
- Та же файловая система эфемерная у всех сервисов Render: файлы пропадают при новом деплое, рестарте и засыпании. Постоянный диск бесплатному web service недоступен ([Deploy for Free](https://render.com/docs/free), [Persistent Disks](https://render.com/docs/disks)).
- Бесплатный web service Render может перезапустить в любой момент ([Deploy for Free](https://render.com/docs/free)).
- На рабочее пространство даётся 750 часов бесплатных инстансов в календарный месяц. Спящий сервис эти часы не тратит. Когда часы кончаются, Render приостанавливает все бесплатные web services до начала следующего месяца ([Deploy for Free](https://render.com/docs/free)).
- Необычно большой исходящий трафик самого сервиса тоже может привести к приостановке бесплатного web service. Восстановление — переход на платный план ([Deploy for Free](https://render.com/docs/free)).

На платном compute plan инстанс при простое остаётся запущенным ([FAQ](https://render.com/docs/faq)). Рестарт и новый деплой по-прежнему стирают эфемерную файловую систему ([FAQ](https://render.com/docs/faq), [Persistent Disks](https://render.com/docs/disks)). Платный план может держать несколько инстансов; у каждого инстанса свои CPU и RAM ([Compute Plans](https://render.com/docs/compute-plans)). Один процесс — это один инстанс.

## Fly.io

Процесс Node слушает один `internal_port` на `0.0.0.0`. Секция `[http_service]` публикует порты 80 и 443 на этот порт; в примере для Node там же `processes = ["app"]` ([Listening Ports](https://docs.fly.io/js/the-basics/listening-ports), [App configuration](https://docs.fly.io/reference/configuration)). Fly Proxy завершает TLS на 443 ([TLS termination](https://docs.fly.io/security/tls-termination)). При первом `fly deploy` приложение с HTTP/HTTPS-сервисом само получает публичные адреса, а проверка снаружи идёт на `https://<имя>.fly.dev` ([Connect to an App Service](https://docs.fly.io/networking/app-services), [Launch a demo app](https://docs.fly.io/getting-started/launch-demo)). `force_https` отвечает на HTTP редиректом 301 на HTTPS ([Public Network Services](https://docs.fly.io/networking/services)).

Свою базу Fly не требует. `fly launch` может включить базу в план запуска; флаг `--no-db` её не создаёт. Приложение без тома и без базы — обычный вариант запуска ([fly launch](https://docs.fly.io/flyctl/cmd/fly_launch)).

Один процесс нужно заказать явно. Первый деплой сервиса с HTTP создаёт две машины, включает автостарт и автостоп и ставит минимум запущенных машин в ноль ([App Availability](https://docs.fly.io/apps/app-availability)). У `fly launch` флаг `--ha` по умолчанию включён, а `--auto-stop` по умолчанию равен `stop` ([fly launch](https://docs.fly.io/flyctl/cmd/fly_launch)). Две машины — это два процесса со своей памятью. Та же страница `fly launch` прямо говорит: если приложение держит данные в памяти или в локальном SQLite, для одной машины, которая остаётся включённой, нужны `--ha=false --auto-stop=off`. Одна машина на уже созданном приложении — `fly scale count 1` или `fly launch --ha=false` / `fly deploy --ha=false` ([App Availability](https://docs.fly.io/apps/app-availability)).

Когда процесс останавливается и память пропадает:

- При `auto_stop_machines = "stop"` прокси останавливает машины, когда приложение несколько минут простаивает и мощностей больше, чем нужно. Цикл останова проходит каждые несколько минут. При `min_machines_running = 0` без трафика останавливаются все машины; следующий запрос снова стартует одну. Холодный старт обычного приложения — около двух секунд или больше. Остановленная машина не тарифицируется за CPU и RAM ([Autostop/autostart](https://docs.fly.io/launch/autostop-autostart)). Останов — это холодный старт, не продолжение того же процесса. Такая конфигурация как раз пишется `fly launch` по умолчанию ([Autostop/autostart](https://docs.fly.io/launch/autostop-autostart)).
- При `auto_stop_machines = "off"` прокси машины не останавливает. Если в `fly.toml` настроек автостопа нет вообще, прокси поднимает уже остановленные машины по запросу и сам их не останавливает ([Autostop/autostart](https://docs.fly.io/launch/autostop-autostart), [App configuration](https://docs.fly.io/reference/configuration)).
- `suspend` сохраняет память: снимок VM включает регистры CPU, содержимое памяти и открытые файлы, и при возобновлении приложение не стартует заново ([Machine Suspend and Resume](https://docs.fly.io/reference/suspend-resume)). Снимок не гарантирован. Холодный старт, уже без этой памяти, бывает при новом деплое, переносе на другой хост, потере или порче снимка, обслуживании платформы и при превышении порога подвешивания. Для suspend нужно не больше 2 ГБ памяти. В отличие от suspend, stop сбрасывает корневую файловую систему машины.
- Корневая файловая система машины эфемерная и рассчитана на данные, которые можно собрать заново при деплое или рестарте. Том для файлов необязателен; это не база Fly ([Fly Volumes](https://docs.fly.io/volumes/overview)). Том сохраняет файлы после рестарта, а не память процесса после stop.
- Память машины по умолчанию в API — 256 МБ, кратно 256 ([Machines resource](https://docs.fly.io/machines/api/machines-resource)). Пример только что задеплоенного web app в документации масштабирования — `shared`, 1 CPU, 256 МБ ([Scale the Number of Machines](https://docs.fly.io/launch/scale-count)).

## Railway

Сервис Railway — контейнер, который запускается одной start command ([Services](https://docs.railway.com/services), [Set a Start Command](https://docs.railway.com/deployments/start-command)). Для Node это `npm start`, `yarn start`, `pnpm start` или `bun start`, если такой скрипт есть в `package.json`, либо явная команда вроде `node main.js` ([No Start Command Could be Found](https://docs.railway.com/deployments/troubleshooting/no-start-command-could-be-found)). Публичная сеть выдаёт сервису домен и автоматический SSL ([Public Networking](https://docs.railway.com/networking/public-networking)). Домен привязывается к порту этого сервиса ([Advanced Usage](https://docs.railway.com/platform/advanced-concepts)). В документации домен назван и `.railway.app`, и `.up.railway.app`: на бесплатном плане у сервиса есть домен `*.up.railway.app` ([Free Plan](https://docs.railway.com/pricing/free-plan), [Migrate from Replit](https://docs.railway.com/platform/migrate-from-replit)).

База не нужна. Сервис создаётся из репозитория, каталога или образа ([Services](https://docs.railway.com/services)). Postgres, Redis, MySQL и MongoDB на бесплатном плане ставятся отдельно, одной кнопкой ([Free Plan](https://docs.railway.com/pricing/free-plan)).

Один процесс — один сервис и одна реплика. Дополнительные реплики создают несколько инстансов, и липких сессий Railway не делает: публичный трафик между репликами региона раздаётся случайно ([Scaling](https://docs.railway.com/deployments/scaling)). У реплик с томом сочетание запрещено: том и несколько реплик вместе не работают ([Volumes](https://docs.railway.com/volumes/reference)).

Когда процесс засыпает и память пропадает:

- Контейнерные сервисы бесплатного плана работают как serverless. Сервис засыпает через 5–10 минут без исходящего трафика и просыпается на следующем запросе. Спящий сервис не тарифицируется за вычисления. Исходящие пакеты — это и ответы на запросы, и NTP, и телеметрия, и соединения с базой; пока они есть, сервис не засыпает ([Free Plan](https://docs.railway.com/pricing/free-plan), [Serverless](https://docs.railway.com/deployments/serverless)). Пробуждение — новый старт процесса, с холодной загрузкой; первый запрос может получить 502. Пока сервис спит, RAM не тарифицируется: $5 тратятся на CPU, RAM, исходящий трафик и том поминутно только у бодрствующего сервиса ([Free Plan](https://docs.railway.com/pricing/free-plan)).
- На бесплатном плане у сервиса потолок 1 vCPU и 0,5 ГБ RAM ([Free Plan](https://docs.railway.com/pricing/free-plan)).
- Когда месячные $5 кончаются, сервисы останавливаются до следующего цикла или до смены плана. Файлы томов и бакетов при этом сохраняются ([Free Plan](https://docs.railway.com/pricing/free-plan)).
- Пробный период новых аккаунтов — 30 дней. В эти дни сервисы при простое не засыпают. После 30 дней или после исчерпания разовых $5 сервисы останавливаются ([Free Plan](https://docs.railway.com/pricing/free-plan)).
- План Hobby держит сервисы включёнными постоянно ([Free Plan](https://docs.railway.com/pricing/free-plan)). Рестарт всё равно перезапускает процесс в контейнере ([Deployments reference](https://docs.railway.com/deployments/reference)).
- Файлы вне тома лежат на эфемерной файловой системе и не переживают деплой. На бесплатном плане у деплоя 1 ГБ такого диска; при превышении сервис могут принудительно остановить и задеплоить заново ([Services](https://docs.railway.com/services)). Том для файлов необязателен.

На бесплатном плане свой домен у контейнерного сервиса недоступен: свой домен на этом плане указан для Website, не для контейнера. HTTPS-адрес контейнера — домен Railway ([Free Plan](https://docs.railway.com/pricing/free-plan)).

## Что это значит для данных в памяти процесса

Все три площадки подходят под ограничение «один процесс, один HTTPS-адрес, без своей базы», если сервис один, реплик и машин одна, а UI и API слушает один порт этого процесса.

Память этого процесса живёт, только пока площадка его не останавливает:

- Render, бесплатный план: засыпание через 15 минут без входящих, рестарт в любой момент, конец 750 часов, приостановка за исходящий трафик. Платный план при простое процесс не останавливает; новый деплой и рестарт эфемерные файлы стирают.
- Fly.io: при данных в памяти документация `fly launch` указывает одну машину без автостопа, `--ha=false --auto-stop=off --no-db`. Обычный запуск — две машины и `auto-stop=stop`, и после нескольких минут простоя процесс стартует заново. `suspend` может сохранить память до деплоя или до случая, когда снимок сбрасывается.
- Railway, бесплатный план: сон через 5–10 минут без исходящих и остановка, когда кончаются $5. Пробные 30 дней и план Hobby при простое процесс не усыпляют; новый деплой и рестарт поднимают процесс заново, а файлы вне тома при деплое пропадают.

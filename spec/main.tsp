import "@typespec/http";
import "@typespec/openapi3";

using TypeSpec.Http;

/**
 * Сервис бронирования звонков. Владелец календаря один и задан заранее.
 *
 * Правила расписания:
 * - часовой пояс Europe/Moscow (UTC+3, без перехода на летнее время);
 * - окно записи — 14 календарных дней, начиная с сегодняшнего дня включительно, и сдвигается вместе с календарём;
 * - часы работы 09:00–18:00 каждый день окна; слот целиком помещается в эти часы;
 * - шаг доступных стартов — 15 минут;
 * - длительность слота равна длительности выбранного типа встречи;
 * - длительность типа кратна 15 минутам и не больше рабочего дня (от 15 до 540 минут);
 * - пересечение интервалов запрещено, в том числе частичное и между разными типами;
 * - следующая встреча может начинаться в момент окончания предыдущей;
 * - уже начавшийся слот недоступен.
 *
 * Хранилище процесса не входит в контракт: сервер может держать данные в памяти.
 */
@service(#{ title: "Календарь звонков" })
@server("http://localhost:3000", "Локальный сервер")
namespace Calendar;

model Host {
  name: "Tota";

  /** Текст владельца рядом с его именем. */
  description: "Принимает записи на звонок";
}

model Schedule {
  timeZone: "Europe/Moscow";
  startStepMinutes: 15;
  workdayStart: "09:00";
  workdayEnd: "18:00";
  windowDays: 14;
  windowStart: plainDate;
  windowEnd: plainDate;
}

model MeetingType {
  id: string;
  name: string;
  description: string;
  durationMinutes: int32;
}

model CreateMeetingType {
  /** Непустое название, пробелы по краям не считаются. */
  @minLength(1)
  @maxLength(120)
  name: string;

  @maxLength(500)
  description: string;

  /** Минуты, кратные шагу 15, от 15 до 540 включительно. */
  @minValue(15)
  @maxValue(540)
  durationMinutes: int32;
}

enum SlotStatus {
  free,
  busy,
}

model Slot {
  start: utcDateTime;
  end: utcDateTime;
  status: SlotStatus;
}

model DaySlots {
  date: plainDate;
  slots: Slot[];
}

model Booking {
  id: string;
  meetingTypeId: string;
  start: utcDateTime;
  end: utcDateTime;

  @maxLength(500)
  note?: string;
}

model CreateBooking {
  meetingTypeId: string;
  start: utcDateTime;

  @maxLength(500)
  note?: string;
}

@error
model BadRequest {
  @statusCode statusCode: 400;
  code: "bad_request";
  message: string;
}

@error
model NotFound {
  @statusCode statusCode: 404;
  code: "not_found";
  message: string;
}

@error
model Conflict {
  @statusCode statusCode: 409;
  code: "conflict";
  message: string;
}

/** Карточка единственного владельца календаря. */
@route("/host")
@get
op getHost(): Host;

/**
 * Параметры окна записи на текущий момент.
 * Даты windowStart и windowEnd включительны и заданы в Europe/Moscow.
 */
@route("/schedule")
@get
op getSchedule(): Schedule;

@route("/meeting-types")
interface MeetingTypes {
  /** Все типы встреч в порядке создания. */
  @get list(): MeetingType[];

  /** Создать тип встречи. Длительность проверяется по правилам расписания. */
  @post create(@body body: CreateMeetingType):
    | {
        @statusCode statusCode: 201;
        @body body: MeetingType;
      }
    | BadRequest;

  @route("{meetingTypeId}")
  @get read(@path meetingTypeId: string): MeetingType | NotFound;

  /**
   * Слоты выбранного типа на одну дату внутри окна.
   * Уже начавшиеся интервалы в ответ не входят.
   * status=busy означает пересечение с существующей записью любого типа.
   */
  @route("{meetingTypeId}/slots")
  @get slots(
    @path meetingTypeId: string,
    @query date: plainDate,
  ): DaySlots | NotFound | BadRequest;
}

@route("/bookings")
interface Bookings {
  /**
   * Предстоящие записи всех типов: момент окончания ещё не наступил.
   * Сортировка по времени начала.
   */
  @get list(): Booking[];

  /**
   * Забронировать свободный слот.
   * Одно и то же время нельзя занять дважды, даже другим типом встречи.
   * Два одновременных запроса на пересекающиеся интервалы завершаются одним успехом и одним конфликтом.
   */
  @post create(@body body: CreateBooking):
    | {
        @statusCode statusCode: 201;
        @body body: Booking;
      }
    | BadRequest
    | NotFound
    | Conflict;
}

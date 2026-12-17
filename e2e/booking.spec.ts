import { expect, type Locator, test } from "@playwright/test";

function moscowIso(offsetDays: number): string {
  const instant = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

async function box(locator: Locator) {
  const value = await locator.boundingBox();
  expect(value).not.toBeNull();
  return value!;
}

async function frameIsGreen(locator: Locator) {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    const paint = [
      style.borderTopColor,
      style.borderRightColor,
      style.borderBottomColor,
      style.borderLeftColor,
      style.outlineColor,
    ].join(" ");
    return paint.replaceAll(/\s/g, "").includes("47,205,95");
  });
}

test("гость подтверждает запись и находит её в админке", async ({ page }) => {
  const note = "Сквозной прогон";
  const today = moscowIso(0);
  const tomorrow = moscowIso(1);

  await page.goto("/");
  await page.getByRole("navigation").getByRole("link", { name: "Записаться" }).click();
  const meetingType = page.getByRole("link", { name: /Встреча 15 минут/ });
  expect(await frameIsGreen(meetingType)).toBe(false);
  await meetingType.hover();
  expect(await frameIsGreen(meetingType)).toBe(true);
  await meetingType.click();
  await expect(page.getByRole("heading", { level: 1, name: "Встреча 15 минут" })).toBeVisible();
  await expect(page.getByText(/Часовой пояс: Europe\/Moscow/)).toBeVisible();

  if (today.slice(0, 7) !== tomorrow.slice(0, 7)) {
    await page.getByRole("button", { name: "Следующий месяц" }).click();
  }

  const slotsLoaded = page.waitForResponse(
    (response) => response.url().includes(`/slots?date=${tomorrow}`) && response.ok(),
  );
  await page.getByRole("button", { name: String(Number(tomorrow.slice(-2))), exact: true }).click();
  await slotsLoaded;

  const slotButtons = page.getByRole("button", { name: /Свободно|Занято/ });
  const slotCount = await slotButtons.count();
  expect(slotCount).toBeGreaterThanOrEqual(3);
  for (let index = 0; index < slotCount; index += 1) {
    const slot = slotButtons.nth(index);
    const timeBox = await box(slot.locator(":scope > *", { hasText: /\d{2}:\d{2}/ }));
    const statusBox = await box(slot.locator(":scope > *", { hasText: /Свободно|Занято/ }));
    expect(timeBox.y + timeBox.height).toBeLessThanOrEqual(statusBox.y + 1);
  }

  const [first, second, third, fourth] = await Promise.all(
    [0, 1, 2, 3].map((index) => box(slotButtons.nth(index))),
  );
  expect(Math.abs(first.y - second.y)).toBeLessThan(4);
  expect(Math.abs(second.y - third.y)).toBeLessThan(4);
  expect(second.x).toBeGreaterThan(first.x + first.width * 0.5);
  expect(third.x).toBeGreaterThan(second.x + second.width * 0.5);
  expect(fourth.y).toBeGreaterThan(first.y + first.height * 0.5);
  for (const square of [first, second, third]) {
    expect(Math.abs(square.width - square.height)).toBeLessThan(8);
  }

  const freeSlot = page.getByRole("button", { name: /Свободно/ }).first();
  await expect(freeSlot).toBeEnabled();
  expect(await frameIsGreen(freeSlot)).toBe(false);
  await freeSlot.hover();
  expect(await frameIsGreen(freeSlot)).toBe(true);
  const slotLabel = (await freeSlot.innerText())
    .replace(/Свободно/g, "")
    .replace(/\s+/g, " ")
    .trim();
  await freeSlot.click();
  await page.getByRole("button", { name: "Продолжить" }).click();
  await page.getByRole("textbox", { name: "Заметка" }).fill(note);
  await page.getByRole("button", { name: "Подтвердить" }).click();

  const saved = page.locator(".confirm");
  await expect(saved.getByRole("heading", { name: "Запись сохранена" })).toBeVisible();
  await expect(saved).toContainText(slotLabel);

  await page.getByRole("navigation").getByRole("link", { name: "Админка" }).click();

  const meetingForm = page.locator("form").filter({
    has: page.getByRole("heading", { name: "Новый тип встречи" }),
  });
  const formContent = await meetingForm.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const borderLeft = Number.parseFloat(style.borderLeftWidth);
    const borderRight = Number.parseFloat(style.borderRightWidth);
    const paddingLeft = Number.parseFloat(style.paddingLeft);
    const paddingRight = Number.parseFloat(style.paddingRight);
    return {
      x: rect.left + borderLeft + paddingLeft,
      width: rect.width - borderLeft - borderRight - paddingLeft - paddingRight,
    };
  });
  const createBox = await box(meetingForm.getByRole("button", { name: "Создать" }));
  expect(createBox.width).toBeLessThan(formContent.width);
  expect(Math.abs(createBox.x - formContent.x)).toBeLessThan(2);

  for (const field of [
    meetingForm.getByRole("textbox", { name: "Название" }),
    meetingForm.getByRole("textbox", { name: "Описание" }),
    meetingForm.getByRole("spinbutton", { name: "Длительность, минуты" }),
  ]) {
    const fieldBox = await box(field);
    expect(Math.abs(fieldBox.width - formContent.width)).toBeLessThan(2);
    expect(Math.abs(fieldBox.x - formContent.x)).toBeLessThan(2);
  }

  const upcoming = page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: "Предстоящие записи" }) });
  await expect(upcoming).toContainText("Встреча 15 минут");
  await expect(upcoming).toContainText(slotLabel);
  await expect(upcoming).toContainText(note);
});

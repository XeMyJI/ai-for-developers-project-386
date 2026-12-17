import { expect, test } from "@playwright/test";

function moscowIso(offsetDays: number): string {
  const instant = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

test("гость подтверждает запись и находит её в админке", async ({ page }) => {
  const note = "Сквозной прогон";
  const today = moscowIso(0);
  const tomorrow = moscowIso(1);

  await page.goto("/");
  await page.getByRole("navigation").getByRole("link", { name: "Записаться" }).click();
  await page.getByRole("link", { name: /Встреча 15 минут/ }).click();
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

  const freeSlot = page.getByRole("button", { name: /Свободно/ }).first();
  await expect(freeSlot).toBeEnabled();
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
  const upcoming = page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: "Предстоящие записи" }) });
  await expect(upcoming).toContainText("Встреча 15 минут");
  await expect(upcoming).toContainText(slotLabel);
  await expect(upcoming).toContainText(note);
});

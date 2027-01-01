import { expect, test } from "@playwright/test";
import { CHORUS, INTRO, loopButton, open, play, record, section, seen, setSpeed } from "./helpers";

for (const speed of [0.5, 1]) {
  test(`shows every dot in order at ${speed}×, then stops at the end of the section`, async ({ page }) => {
    const errors = await open(page);
    await setSpeed(page, `${speed}×`);
    await section(page, "Intro").click();
    await record(page);
    await play(page);
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible({ timeout: 20_000 });

    // It ends by going back to the first note.
    await expect.poll(async () => (await seen(page)).length).toBe(INTRO.length + 1);
    const log = await seen(page);
    expect(log.map((s) => s.dot)).toEqual([...INTRO, INTRO[0]]);
    // One finger per fret, index on fret 2.
    expect(log.map((s) => s.finger)).toEqual(["2", "4", "1", "3", "4", "1", "3", "2"]);
    // Second note to last note is 5 beats at 90 beats a minute.
    const seconds = (log[6]!.at - log[1]!.at) / 1000;
    expect(Math.abs(seconds - (5 * 60) / 90 / speed)).toBeLessThan(0.4);
    expect(errors).toEqual([]);
  });
}

test("a looped section repeats cleanly, with the hand following", async ({ page }) => {
  await open(page);
  await section(page, "Chorus 1").click();
  await loopButton(page).click();
  await record(page);
  await play(page);
  // The chorus lasts 5.3 s. Wait for two full passes and the start of a third.
  await expect.poll(async () => (await seen(page)).length, { timeout: 25_000 }).toBeGreaterThanOrEqual(15);
  const log = await seen(page);
  const pass = [...CHORUS, null];
  expect(log.slice(0, 15).map((s) => s.dot)).toEqual([...pass, ...pass, CHORUS[0]]);
  expect(log.slice(7, 13).map((s) => s.finger)).toEqual(["4", "2", "4", "2", "2", "3"]);
  const length = (log[8]!.at - log[1]!.at) / 1000;
  expect(Math.abs(length - 16 / 3)).toBeLessThan(0.3);
});

test("count-in waits one bar before the first note", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: /^Speed/ }).click();
  await page.getByRole("switch", { name: /Count-in/ }).click();
  await page.keyboard.press("Escape");
  await record(page);
  await play(page);
  await expect(page.locator(".readout")).toContainText("Count-in");
  // No string is struck while the clicks sound.
  await expect(page.getByTestId("struck")).toHaveCount(0);
  await expect.poll(async () => (await seen(page)).length, { timeout: 10_000 }).toBeGreaterThanOrEqual(2);
  const [first, second] = await seen(page);
  // One bar of clicks (2.67 s) and one beat (0.67 s).
  expect((second!.at - first!.at) / 1000).toBeGreaterThan(3.1);
});

test("the speed trainer rises after three loops, and holds on Not yet", async ({ page }) => {
  test.slow();
  await open(page);
  // Loop the first two notes with the keyboard, to keep the test short.
  await page.getByTestId("tab").focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.getByRole("button", { name: /^Speed/ }).click();
  await page.getByRole("switch", { name: /Speed trainer/ }).click();
  await page.keyboard.press("Escape");
  const trainer = page.getByTestId("trainer");
  await expect(trainer).toContainText("0.5× Loop 1 of 3");
  await play(page);
  await expect(trainer).toContainText("Loop 3 of 3", { timeout: 12_000 });
  await page.getByRole("button", { name: "Not yet" }).click();
  await expect(trainer).toContainText("0.5× Loop 1 of 3");
  await expect(trainer).toContainText("0.5× Loop 3 of 3", { timeout: 12_000 });
  await expect(trainer).toContainText("0.75× Loop 1 of 3", { timeout: 6_000 });
  await expect(page.getByRole("button", { name: "Speed: 0.75×" })).toBeVisible();
});

test("a struck string lights up, and again for each new note", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("struck")).toHaveCount(0);
  await play(page);
  await expect(page.getByTestId("struck")).toHaveAttribute("data-row", "0");
  const strike = await page.getByTestId("struck").getAttribute("data-strike");
  await expect(page.getByTestId("struck")).toHaveAttribute("data-row", "1");
  expect(await page.getByTestId("struck").getAttribute("data-strike")).not.toBe(strike);
});

test("the fret window slides up for the bridge and marks the place on the whole neck", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("nut")).toHaveCount(1);
  await section(page, "Bridge").click();
  await expect(page.getByTestId("fret-number")).toHaveText(["6", "7", "8", "9", "10"]);
  await expect(page.getByTestId("neck-window")).toHaveAttribute("data-first", "6");
  await expect(page.getByTestId("nut")).toHaveCount(0);
});

test("fingers stay on the sounding note through the whole song, slides included", async ({ page }) => {
  test.slow();
  const errors = await open(page);
  await page.evaluate(() => {
    const log = { frames: 0, slid: 0, worst: 0, missing: 0, at: "" };
    (window as unknown as { log: typeof log }).log = log;
    const look = () => {
      requestAnimationFrame(look);
      const dot = document.querySelector<SVGGElement>("[data-testid=dot]");
      // A fading dot belongs to a note whose finger is already leaving for the next.
      if (!dot || dot.dataset.fret === "0" || Number(dot.getAttribute("opacity")) < 1) return;
      log.frames++;
      const finger = document.querySelector<HTMLElement>("[data-testid=finger][data-pressed=true]");
      if (!finger) return void log.missing++;
      const circle = dot.querySelector("circle")!;
      const [x, y] = [Number(circle.getAttribute("cx")), Number(circle.getAttribute("cy"))];
      const half = parseFloat(finger.style.width) / 2;
      const dx = Math.abs(parseFloat(finger.style.left) + half - x);
      // The dot has to sit inside the rounded fingertip.
      const above = Math.max(0, parseFloat(finger.style.top) + Number(circle.getAttribute("r")) - y);
      if (dx + above > log.worst) [log.worst, log.at] = [dx + above, dot.dataset.note!];
      if (document.querySelector("[data-testid=readout]")!.textContent!.includes("slide to")) log.slid++;
    };
    look();
  });
  await play(page);
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible({ timeout: 45_000 });
  const log = await page.evaluate(() => (window as unknown as { log: { frames: number; slid: number; worst: number; missing: number; at: string } }).log);
  expect(log.frames).toBeGreaterThan(200);
  expect(log.slid).toBeGreaterThan(10);
  expect(log.missing).toBe(0);
  expect(log.worst, `note ${log.at}`).toBeLessThan(1);
  expect(errors).toEqual([]);
});

test("a slide moves the note and hand along the string, without a new pick", async ({ page }) => {
  await open(page);
  await section(page, "Bridge").click();
  await expect(page.getByTestId("readout")).toContainText("fret 7, slide to fret 9");
  const x = () => page.locator("[data-testid=dot] circle").evaluate((c) => Number(c.getAttribute("cx")));
  // Let the neck finish moving up.
  await page.waitForTimeout(500);
  const start = await x();
  await play(page);
  // Watched from inside the page, because the slide lasts a third of a second.
  const strike = await page
    .waitForFunction((from) => {
      const dot = document.querySelector<HTMLElement>("[data-testid=dot]");
      const moved = Number(dot?.querySelector("circle")!.getAttribute("cx")) < from - 20;
      return dot?.dataset.fret === "7" && moved && document.querySelector<HTMLElement>("[data-testid=struck]")!.dataset.strike;
    }, start)
    .then((found) => found.jsonValue());
  await expect(page.getByTestId("dot")).toHaveAttribute("data-fret", "9");
  expect(await page.getByTestId("struck").getAttribute("data-strike")).toBe(strike);
  await expect(page.locator("[data-testid=finger][data-pressed=true]")).toHaveAttribute("data-finger", "3");
});

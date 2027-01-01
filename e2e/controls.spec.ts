import { expect, test } from "@playwright/test";
import { loopButton, open, play, section } from "./helpers";

const part = "track-part";

test("neck is drawn in teacher view", async ({ page }) => {
  await open(page);
  const names = page.getByTestId("string-name");
  await expect(names).toHaveText(["E", "A", "D", "G", "B", "e"]);
  expect((await names.first().boundingBox())!.y).toBeLessThan((await names.last().boundingBox())!.y);
  const neck = (await page.locator(".neck").boundingBox())!;
  expect((await page.getByTestId("nut").boundingBox())!.x).toBeGreaterThan(neck.x + neck.width / 2);
  // Index nearest the nut, pinky nearest the body.
  const x = async (finger: number) => (await page.locator(`[data-finger="${finger}"]`).boundingBox())!.x;
  expect(await x(1)).toBeGreaterThan(await x(2));
  expect(await x(3)).toBeGreaterThan(await x(4));
  // Nothing pushes the page sideways on a phone.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("the tab engine's logo is shown whole and uncovered", async ({ page }) => {
  await open(page);
  const { inside, clear } = await page.evaluate(() => {
    const strip = document.querySelector(".tab-scroll")!.getBoundingClientRect();
    const line = document.querySelector(".tab-line")!.getBoundingClientRect();
    const sheet = document.querySelector(".at-surface")!.getBoundingClientRect();
    // The strip is as tall as the whole drawing, and the line sits behind it.
    return { inside: sheet.top >= strip.top - 1 && sheet.bottom <= strip.bottom + 1, clear: getComputedStyle(document.querySelector(".tab-line")!).zIndex === "-1" && line.height > 0 };
  });
  expect(inside).toBe(true);
  expect(clear).toBe(true);
});

test("Space plays and pauses, also after clicking a button", async ({ page }) => {
  await open(page);
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
  await expect(page.getByTestId("dot")).toHaveCount(1);
  await loopButton(page).click();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(loopButton(page)).toHaveAttribute("aria-pressed", "true");
});

test("every control works by keyboard", async ({ page, isMobile }) => {
  await open(page);
  const reach = async (name: string | RegExp, role: "button" | "switch" | "slider" = "button") => {
    const target = page.getByRole(role, { name, exact: typeof name === "string" });
    for (let i = 0; i < 45; i++) {
      await page.keyboard.press("Tab");
      if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return target;
    }
    throw new Error(`Tab never reached ${name}`);
  };
  if (isMobile) {
    await reach(/Fretboard settings/);
    await page.keyboard.press("Enter");
  }
  await reach("Nashville number");
  await page.keyboard.press("Space");
  await expect(page.getByTestId("dot")).toHaveText("4");
  await reach("Show hand", "switch");
  await page.keyboard.press("Space");
  await expect(page.getByTestId("hand")).toHaveCount(0);
  await reach("Next phrase");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId(part)).toHaveText("Phrase 2 · 0:05–0:10");
  await reach("Loop phrase");
  await page.keyboard.press("Enter");
  await expect(loopButton(page)).toHaveAttribute("aria-pressed", "true");
  await reach(/Bridge/);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId(part)).toHaveText("Bridge · 0:26–0:32");
  // The speed menu opens on the chosen speed and gives focus back.
  await reach(/^Speed/);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Speed: 0.9×" })).toBeFocused();
  // Left of the bridge is outside the loop, so the loop lets go.
  await reach("Position in the song", "slider");
  await page.keyboard.press("ArrowRight");
  await expect(loopButton(page)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(loopButton(page)).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByTestId(part)).toHaveText("Full song · 0:00–0:37");
});

test("dragging on the tab loops that stretch, snapped to beats", async ({ page }) => {
  await open(page);
  const tab = page.getByTestId("tab");
  await tab.scrollIntoViewIfNeeded();
  const box = (await tab.boundingBox())!;
  const line = (await page.locator(".tab-line").boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(line.x + line.width / 2 + 4, y);
  await page.mouse.down();
  await page.mouse.move(line.x + 60, y, { steps: 4 });
  await page.mouse.move(line.x + 100, y, { steps: 4 });
  await page.waitForTimeout(100);
  await page.mouse.up();
  await expect(page.getByTestId(part)).toHaveText("Your loop · 0:00–0:02");
  await expect(loopButton(page)).toHaveAttribute("aria-pressed", "true");
  await play(page);
  // Three notes, then back to the first.
  await expect(page.getByTestId("dot")).toHaveAttribute("data-fret", "2");
  await expect(page.getByTestId("dot")).toHaveAttribute("data-fret", "3");
});

test("dragging the timeline out of the loop turns the loop off", async ({ page }) => {
  await open(page);
  await section(page, "Intro").click();
  await loopButton(page).click();
  const slider = (await page.getByRole("slider", { name: "Position in the song" }).boundingBox())!;
  await page.mouse.move(slider.x + 4, slider.y + slider.height / 2);
  await page.mouse.down();
  await page.mouse.move(slider.x + slider.width * 0.75, slider.y + slider.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(loopButton(page)).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByTestId(part)).toContainText("Full song");
  await expect(page.getByTestId("neck-window")).toHaveAttribute("data-first", "6");
});

test("key, octave and search wait for later phases", async ({ page, isMobile }) => {
  await open(page);
  if (isMobile) await page.getByRole("button", { name: /Fretboard settings/ }).click();
  for (const name of [/^Key:/, "Down one octave", "Up one octave", "Search"])
    await expect(page.getByRole("button", { name })).toBeDisabled();
});

test("announces the note only while paused", async ({ page }) => {
  await open(page);
  const live = page.locator("[aria-live=polite]");
  await expect(live).toContainText("G  ·  low E string, fret 3");
  await play(page);
  await expect(live).toBeEmpty();
});

test("less motion: the lit string stays flat and nothing glides", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await play(page);
  await expect(page.getByTestId("struck")).toHaveCount(1);
  expect(await page.locator("[data-testid=struck] > g").evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
});

test("volume sits beside Play, works by mouse and keyboard, and is remembered", async ({ page }) => {
  await open(page);
  const slider = page.getByRole("slider", { name: "Volume" });
  await expect(slider).toHaveValue("50");
  const play = (await page.locator("button.play").boundingBox())!;
  const box = (await slider.boundingBox())!;
  const width = page.viewportSize()!.width;
  // Play stays in the middle, with the volume to its right and inside the screen.
  expect(Math.abs(play.x + play.width / 2 - width / 2)).toBeLessThan(2);
  expect(box.x).toBeGreaterThan(play.x + play.width);
  expect(box.x + box.width).toBeLessThan(width);
  expect(box.width).toBeGreaterThan(40);

  await page.mouse.click(box.x + box.width - 2, box.y + box.height / 2);
  await expect(slider).toHaveValue("100");
  await page.keyboard.press("ArrowLeft");
  await expect(slider).toHaveValue("95");
  await page.getByRole("button", { name: "Mute" }).click();
  await expect(slider).toHaveValue("0");
  await page.reload();
  await expect(slider).toHaveValue("0");
  await page.getByRole("button", { name: "Turn sound on" }).click();
  await expect(slider).toHaveValue("95");
  // The mouse was used last, so Space still plays.
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeEnabled({ timeout: 30_000 });
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
});

test("the volume changes what reaches the speakers, and 0 is silent", async ({ page }) => {
  await page.addInitScript(() => {
    // The last node joined to the speakers is the site's own volume.
    const connect = AudioNode.prototype.connect as (this: AudioNode, to: AudioNode) => AudioNode;
    AudioNode.prototype.connect = function (this: AudioNode, to: AudioNode) {
      if (to instanceof AudioDestinationNode) {
        const meter = new AnalyserNode(this.context, { fftSize: 32768 });
        connect.call(this, meter);
        (window as unknown as { meter: AnalyserNode }).meter = meter;
      }
      return connect.call(this, to);
    } as typeof AudioNode.prototype.connect;
  });
  await open(page);
  const level = async (volume: string) => {
    await page.getByRole("slider", { name: "Volume" }).fill(volume);
    await page.waitForTimeout(900);
    return page.evaluate(async () => {
      let sum = 0;
      for (let i = 0; i < 4; i++) {
        await new Promise((done) => setTimeout(done, 700));
        const wave = new Float32Array(32768);
        (window as unknown as { meter: AnalyserNode }).meter.getFloatTimeDomainData(wave);
        sum += wave.reduce((s, x) => s + x * x, 0);
      }
      return Math.sqrt(sum / 4 / 32768);
    });
  };
  await play(page);
  const normal = await level("50");
  expect(normal).toBeGreaterThan(0.004);
  expect(await level("100")).toBeGreaterThan(normal * 2);
  expect(await level("0")).toBeLessThan(0.0001);
});

import { expect, test, type Page } from "@playwright/test";

/** Every dot the pattern should show, in order: [row, fret]. Row 0 is low E, on top. */
const EXPECTED = [
  [0, 3], [0, 5], [1, 2], [1, 4],
  [1, 5], [2, 2], [2, 4],
  [3, 2], [3, 4], [4, 2], [4, 3], [4, 5], [5, 2], [5, 3], [5, 5],
  [4, 3], null /* rest: no dot */, [2, 0],
];

type Seen = { dot: number[] | null; at: number };

/** Logs every change of dot as the page draws it. */
async function recordDots(page: Page) {
  await page.evaluate(() => {
    const seen: { dot: number[] | null; at: number }[] = [];
    (window as unknown as { seen: typeof seen }).seen = seen;
    let last = "none";
    new MutationObserver(() => {
      const dots = [...document.querySelectorAll<SVGGElement>("[data-testid=dot]")];
      const id = dots.map((d) => d.dataset.note).join() || "none";
      if (id === last) return;
      last = id;
      const dot = dots[0] ? [Number(dots[0].dataset.row), Number(dots[0].dataset.fret)] : null;
      seen.push({ dot, at: performance.now() });
    }).observe(document.querySelector(".fretboard")!, { subtree: true, childList: true, attributes: true });
  });
}

const seenDots = (page: Page) => page.evaluate(() => (window as unknown as { seen: Seen[] }).seen);

for (const speed of [0.5, 1]) {
  test(`shows every dot in order at ${speed}×`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

    await page.goto("/");
    await page.getByRole("button", { name: `${speed}×`, exact: true }).click();
    const play = page.getByRole("button", { name: "Play", exact: true });
    await expect(play).toBeEnabled({ timeout: 30_000 });
    await recordDots(page);
    await play.click();
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
    await expect(play).toBeVisible({ timeout: 45_000 }); // finished

    const seen = await seenDots(page);
    // The last entry is the dot clearing when the pattern ends.
    expect(seen.map((s) => s.dot)).toEqual([...EXPECTED, null]);

    // First dot to last dot is 14 beats at 80 beats a minute: 10.5 s at full speed.
    const seconds = (seen[EXPECTED.length - 1]!.at - seen[0]!.at) / 1000;
    expect(Math.abs(seconds - 10.5 / speed)).toBeLessThan(0.5);
    expect(errors).toEqual([]);
  });
}

test("neck is drawn in teacher view", async ({ page }) => {
  await page.goto("/");
  const names = page.getByTestId("string-name");
  await expect(names).toHaveText(["E", "A", "D", "G", "B", "e"]);
  const first = (await names.first().boundingBox())!;
  const last = (await names.last().boundingBox())!;
  expect(first.y).toBeLessThan(last.y);

  const neck = (await page.locator(".neck").boundingBox())!;
  const nut = (await page.getByTestId("nut").boundingBox())!;
  expect(nut.x).toBeGreaterThan(neck.x + neck.width / 2);
  // Nothing pushes the page sideways on a phone.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("Play works the moment it turns on, and stays on Pause", async ({ page }) => {
  await page.goto("/");
  await page.locator("button.play:enabled").click({ timeout: 30_000 });
  await expect(page.getByTestId("dot")).toHaveCount(1);
  await page.waitForTimeout(1500);
  await expect(page.locator("button.play")).toHaveText("Pause");
});

test("pausing keeps the note on screen, back to start clears it", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Play", exact: true }).click({ timeout: 30_000 });
  await expect(page.getByTestId("readout")).toHaveText("A · low E string, fret 5 · Pinky");
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
  await expect(page.getByTestId("dot")).toHaveCount(1);
  await page.getByRole("button", { name: "Back to start" }).click();
  await expect(page.getByTestId("dot")).toHaveCount(0);
});

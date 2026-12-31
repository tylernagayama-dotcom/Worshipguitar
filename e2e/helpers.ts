import { expect, type Page } from "@playwright/test";

/** The first section, in order: [row, fret]. Row 0 is low E, on top. */
export const INTRO = [[0, 3], [0, 5], [1, 2], [1, 4], [1, 5], [2, 2], [2, 4]];
export const CHORUS = [[1, 4], [2, 2], [2, 4], [3, 2], [4, 2], [4, 3]];

export async function open(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeEnabled({ timeout: 30_000 });
  return errors;
}

export const play = (page: Page) => page.getByRole("button", { name: "Play", exact: true }).click();
export const section = (page: Page, name: string) => page.locator(".parts").getByRole("button", { name });
export const loopButton = (page: Page) => page.getByRole("button", { name: "Loop", exact: true });

export async function setSpeed(page: Page, speed: string) {
  await page.getByRole("button", { name: /^Speed/ }).click();
  await page.getByRole("button", { name: speed, exact: true }).click();
  await page.keyboard.press("Escape");
}

export type Seen = { dot: number[] | null; finger: string | null; at: number };

/** Logs every change of dot as the page draws it, with the finger pressing at that moment. */
export async function record(page: Page) {
  await page.evaluate(() => {
    const seen: Seen[] = [];
    (window as unknown as { seen: Seen[] }).seen = seen;
    type Seen = { dot: number[] | null; finger: string | null; at: number };
    const look = () => {
      const dot = document.querySelector<SVGGElement>("[data-testid=dot]");
      const now = dot ? [Number(dot.dataset.row), Number(dot.dataset.fret)] : null;
      if (seen.length > 0 && JSON.stringify(now) === JSON.stringify(seen.at(-1)!.dot)) return;
      const finger = document.querySelector<HTMLElement>("[data-testid=finger][data-pressed=true]")?.dataset.finger ?? null;
      seen.push({ dot: now, finger, at: performance.now() });
    };
    look();
    new MutationObserver(look).observe(document.querySelector(".fretboard")!, { subtree: true, childList: true, attributes: true });
  });
}
export const seen = (page: Page) => page.evaluate(() => (window as unknown as { seen: Seen[] }).seen);

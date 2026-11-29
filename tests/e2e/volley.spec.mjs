import { test, expect } from "@playwright/test";
import { dismissConsentIfShown, mockGithub } from "./helpers.mjs";

// Home → About: the Volley by default, the paper toss on request or as the
// fallback when the player model cannot load.
const runway = (page) => page.evaluate(() => {
  const seam = document.querySelector('.paper-home-sequence > div[aria-hidden="true"]');
  const about = document.getElementById("about");
  const run = about.closest(".pass-about-run") || about.parentElement;
  const start = seam.getBoundingClientRect().top + scrollY - innerHeight;
  return { start, travel: run.getBoundingClientRect().top + scrollY - start, seam: seam.offsetHeight / innerHeight };
});
const ready = (page) => expect(page.locator(".paper-home-sequence[data-paper-ready]")).toHaveCount(1, { timeout: 45_000 });

test("the Volley carries Home into About and hands the page back", async ({ page, context }) => {
  await mockGithub(context);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await dismissConsentIfShown(page, 6000);
  await page.evaluate(() => window.scrollTo(0, 120));
  await ready(page);
  const r = await runway(page);
  expect(r.seam).toBeGreaterThan(2.5); // the Volley's longer runway
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), r.start + r.travel * 0.5);
  await expect(page.locator("canvas.paper-room[data-visible]")).toHaveCount(1);
  await expect(page.locator("html")).toHaveClass(/paper-in-view/);
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), r.start + r.travel + 4);
  await expect(page.locator("canvas.paper-room[data-visible]")).toHaveCount(0);
  await expect(page.locator("#about")).toHaveJSProperty("inert", false);
  await expect(page.locator("#about")).toHaveAttribute("data-paper-arrived", "");
  expect(errors, errors.join("\n")).toEqual([]);
});

test("?transition=paper keeps the paper toss", async ({ page, context }) => {
  await mockGithub(context);
  await page.goto("/?transition=paper");
  await dismissConsentIfShown(page, 6000);
  await page.evaluate(() => window.scrollTo(0, 120));
  await ready(page);
  expect((await runway(page)).seam).toBeLessThan(2);
});

test("the paper toss stands in when the player model fails", async ({ page, context }) => {
  await mockGithub(context);
  await context.route("**/volley/cr7.glb", (route) => route.fulfill({ status: 404, body: "missing" }));
  await page.goto("/");
  await dismissConsentIfShown(page, 6000);
  await page.evaluate(() => window.scrollTo(0, 120));
  await ready(page);
  expect((await runway(page)).seam).toBeLessThan(2);
});

import { test, expect } from "@playwright/test";
import { dismissConsentIfShown, mockGithub } from "./helpers.mjs";

test("the crane unfolds into About and folds back into Home @xbrowser", async ({ page, context }) => {
  await mockGithub(context);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error" && /shader|WebGLProgram/i.test(message.text())) errors.push(message.text());
  });
  await page.goto("/");
  await dismissConsentIfShown(page);
  const runway = page.locator(".paper-home-sequence[data-paper-ready] > div[aria-hidden=true]");
  await expect(runway).toBeAttached({ timeout: 30_000 });
  const seek = progress => runway.evaluate((seam, p) => {
    const start = seam.getBoundingClientRect().top + scrollY - innerHeight;
    const end = document.querySelector(".pass-about-run").getBoundingClientRect().top + scrollY;
    window.scrollTo({ top: start + (end - start) * p, behavior: "instant" });
    // Let the scroll paint, as any real scroll does, before assertions read the
    // page. Querying in the same instant as the jump crashes Playwright's
    // Firefox build (a native null dereference); two frames is reliably clean.
    return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, progress);
  const about = page.locator("#about");
  await seek(.6);
  await expect(runway.locator("canvas")).toBeVisible();
  await expect(about).toHaveJSProperty("inert", true);
  await seek(.86);
  await expect(about).toHaveAttribute("data-paper-front", "");
  await seek(1.01);
  await expect(about).toHaveJSProperty("inert", false);
  await expect(runway.locator("canvas")).toBeHidden();
  await seek(.6);
  await expect(runway.locator("canvas")).toBeVisible();
  await seek(.12);
  await expect(page.locator("#hero")).toHaveAttribute("data-paper-front", "");
  await seek(-.01);
  await expect(page.locator("#hero")).toHaveJSProperty("inert", false);
  await expect(runway.locator("canvas")).toBeHidden();
  expect(errors).toEqual([]);
});

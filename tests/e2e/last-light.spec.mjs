import { test, expect } from "@playwright/test";
import { dismissConsentIfShown, mockGithub } from "./helpers.mjs";

// Selected Work → Let's Talk: one reversible progress value drives the dusk,
// the dark tube, the prism and the reveal of the contact form.
const toProgress = (page, q) => page.evaluate((value) => {
  const desk = document.querySelector(".archive-desk");
  const runway = desk.querySelector(".archive-travel");
  const landing = desk.querySelector(".project-landing");
  const top = desk.getBoundingClientRect().top + scrollY;
  // The desk holds, usable, for --dusk-hold before the dusk begins.
  const hold = parseFloat(getComputedStyle(desk).getPropertyValue("--dusk-hold")) || 0;
  const start = top + runway.offsetTop + runway.offsetHeight + Math.max(0, landing.offsetHeight - innerHeight) + hold;
  const end = document.getElementById("contact").getBoundingClientRect().top + scrollY;
  window.scrollTo({ top: start + (end - start) * value, behavior: "instant" });
}, q);
const progress = page => page.evaluate(() => Number(document.querySelector(".archive-desk").dataset.dusk));

test("Last Light runs forward and back between the desk and Let's Talk", async ({ page, context }) => {
  await mockGithub(context);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/#projects");
  await dismissConsentIfShown(page, 6000);
  await expect(page.locator(".archive-desk[data-painted]")).toHaveCount(1, { timeout: 30_000 });
  await expect(page.locator("#contact")).toHaveCount(1, { timeout: 30_000 });
  const contact = page.locator("#contact");

  await toProgress(page, 0.3);
  await expect.poll(() => progress(page)).toBeCloseTo(0.3, 1);
  // The desk's controls stand aside; the heading waits for the light.
  await expect(page.locator(".project-composition")).toHaveJSProperty("inert", true);
  await expect.poll(() => contact.evaluate(el => el.style.getPropertyValue("--talk"))).toBe("0.0000");

  // In the dark the canvas rises above the page and the Prism waits.
  await toProgress(page, 0.7);
  await expect.poll(() => progress(page)).toBeCloseTo(0.7, 1);
  await expect(page.locator(".dusk-host canvas")).toHaveCount(1);
  await expect(contact).toHaveAttribute("data-veiled", "");

  // At the end the page is ordinary again: nothing covers or hides the form.
  await toProgress(page, 1.02);
  await expect.poll(() => progress(page)).toBe(1);
  await expect(page.locator(".dusk-host")).toBeHidden();
  await expect(contact).not.toHaveAttribute("data-veiled", "");
  await expect.poll(() => contact.evaluate(el => el.style.getPropertyValue("--talk"))).toBe("");
  await expect(page.getByRole("heading", { name: "Let's Talk" })).toBeVisible();
  await page.locator("#contact-name").fill("Ada");
  await expect(page.locator("#contact-name")).toHaveValue("Ada");

  // And back to the desk, which is usable again.
  await toProgress(page, 0);
  await expect.poll(() => progress(page)).toBe(0);
  await expect(page.locator(".archive-desk canvas")).toHaveCount(1);
  await expect(page.locator(".project-composition")).toHaveJSProperty("inert", false);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("reduced motion: no dusk runway, Let's Talk follows the desk directly", async ({ page, context }) => {
  await mockGithub(context);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#projects");
  await expect(page.locator("#contact")).toHaveCount(1, { timeout: 30_000 });
  expect(await page.locator(".dusk-travel").evaluate(el => el.offsetHeight)).toBe(0);
  await expect(page.locator(".dusk-host")).toHaveCount(0);
  await page.locator("#contact").scrollIntoViewIfNeeded();
  await expect(page.getByRole("heading", { name: "Let's Talk" })).toBeVisible();
});

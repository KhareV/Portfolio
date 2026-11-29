import { test, expect } from "@playwright/test";
import { dismissConsentIfShown, mockGithub } from "./helpers.mjs";

test("About ticket tears on demand, scroll carries it into the archive slot @xbrowser", async ({ page, context }) => {
  await mockGithub(context);
  await page.goto("/#about", { waitUntil: "domcontentloaded" });
  await dismissConsentIfShown(page);
  const rail = page.locator("[data-enhanced] .pass-track");
  await expect(rail).toBeAttached();
  // The deep link lands on #about once the page settles; scroll only after
  // that, or the landing moves the page out from under this test.
  const aboutOffset = () => page.evaluate(() => Math.abs(document.getElementById("about").getBoundingClientRect().top));
  await expect.poll(aboutOffset, { timeout: 15000 }).toBeLessThan(2);
  await page.waitForTimeout(400);
  await expect.poll(aboutOffset).toBeLessThan(2);
  const scrollToProgress = progress => rail.evaluate((el, value) => {
    const travel = el.offsetHeight - el.firstElementChild.offsetHeight;
    window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top + travel * value, behavior: "instant" });
  }, progress);
  const pass = page.locator(".ticket-pass");
  await scrollToProgress(0.4);
  const stub = page.getByRole("button", { name: "Tear ticket to open GitHub Stats" });
  await expect(stub).toBeVisible();
  await expect(pass).not.toHaveAttribute("data-docking", "");
  // Scrolling on: the stub flies toward the slot on the light table.
  await scrollToProgress(0.65);
  await expect(pass).toHaveAttribute("data-docking", "");
  await expect(page.locator(".pass-flight")).toHaveCSS("opacity", "1");
  const stats = page.locator(".pass-github");
  await scrollToProgress(1.01);
  await expect(stats).toHaveCSS("transform", "none");
  await expect(stats.getByRole("link").first()).toBeVisible();
  // The stub still tears by hand, and the pass resets from the top.
  await scrollToProgress(0.4);
  await stub.press("Enter");
  await expect(page.locator(".tear-ticket")).toHaveAttribute("data-used", "");
  await scrollToProgress(-0.02);
  await expect(page.locator(".tear-ticket")).not.toHaveAttribute("data-used", "");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".pass-track")).toBeHidden();
});

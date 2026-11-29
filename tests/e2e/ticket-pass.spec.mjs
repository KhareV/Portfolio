import { test, expect } from "@playwright/test";
import { dismissConsentIfShown, mockGithub } from "./helpers.mjs";

test("About ticket holds, tears, and expands into the live stats section @xbrowser", async ({ page, context }) => {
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
  await scrollToProgress(0.48);
  const stub = page.getByRole("button", { name: "Tear ticket to open GitHub Stats" });
  await expect(stub).toBeVisible();
  await stub.locator(".tear-ticket__stub").hover();
  await page.mouse.wheel(0, 500);
  await expect.poll(() => rail.evaluate(el =>
    -el.getBoundingClientRect().top / (el.offsetHeight - el.firstElementChild.offsetHeight)
  )).toBeCloseTo(0.5, 2);
  await expect(page.locator("html")).not.toHaveClass(/paper-in-view/);
  await stub.press("Enter");
  const stats = page.locator(".pass-github");
  await expect(stats).toHaveCSS("opacity", "1");
  const preview = await stats.boundingBox();
  const width = page.viewportSize().width;
  expect(preview.width).toBeLessThan(width / 2);
  expect(preview.x + preview.width / 2).toBeCloseTo(width / 2, 0);
  await scrollToProgress(1.01);
  await expect(stats).toHaveCSS("transform", "none");
  await expect(stats.getByRole("link").first()).toBeVisible();
  await scrollToProgress(-0.02);
  await expect(page.locator(".tear-ticket")).not.toHaveAttribute("data-used", "");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".pass-track")).toBeHidden();
});

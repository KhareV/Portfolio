// P-07/P-08/P-16/P-18: no offscreen rendering, no leaked contexts, no detached playing videos, idle settles.
import { test, expect } from "./fixtures.mjs";
import { mockGithub, dismissConsentIfShown, scrollToId, DRAW_COUNTER, offscreenDrawsDuring } from "./helpers.mjs";

test.beforeEach(async ({ context }) => {
  await mockGithub(context);
  await context.addInitScript(DRAW_COUNTER);
});

const drawsDuring = async (page, ms) => {
  const a = await page.evaluate(() => window.__draws);
  await page.waitForTimeout(ms);
  return (await page.evaluate(() => window.__draws)) - a;
};

test("the pinned calendar reuses its frame until the camera starts moving", async ({ page }) => {
  await page.goto("/#projects");
  await dismissConsentIfShown(page, 6000);
  const desk = page.locator(".archive-desk[data-painted]");
  await expect(desk).toBeVisible();
  const move = (offset) => desk.evaluate(async (root, offset) => {
    const plate = root.querySelector(".archive-plate-wrap");
    const index = root.querySelector(".archive-index");
    const top = root.getBoundingClientRect().top + scrollY;
    const pin = parseFloat(getComputedStyle(plate).top);
    const start = index.offsetTop - plate.offsetHeight - pin;
    window.scrollTo({ top: top + start + offset, behavior: "instant" });
    // Wait for scroll, then the scene's scheduled paint.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return {
      draws: root.querySelector("canvas").__draws,
      clip: getComputedStyle(index).clipPath,
      y: plate.getBoundingClientRect().top,
    };
  }, offset);
  await move(50);
  const dates = desk.locator(".day-buttons button");
  await dates.nth(10).focus();
  await page.keyboard.press("ArrowRight");
  await expect(dates.nth(17)).toBeFocused();
  await expect(dates.nth(17)).toHaveAttribute("tabindex", "0");
  await expect(dates.nth(10)).toHaveAttribute("tabindex", "-1");
  const pinned = await move(60);
  expect(pinned.draws).toBeGreaterThan(0);
  const scrolled = await move(140);
  expect(scrolled.clip).not.toBe(pinned.clip);
  expect(scrolled.y).toBeCloseTo(pinned.y, 0);
  expect(scrolled.draws).toBe(pinned.draws);
  const unpinned = await move(-120);
  expect(unpinned.y).toBeGreaterThan(scrolled.y);
  expect(unpinned.draws).toBeGreaterThan(scrolled.draws);
});

test("the ticket's edge glint is set on the glint alone, not inherited by both pages", async ({ page }) => {
  await page.goto("/#about");
  await dismissConsentIfShown(page, 6000);
  const rail = page.locator("[data-enhanced] .pass-track");
  await expect(rail).toBeAttached();
  const aboutOffset = () => page.evaluate(() => Math.abs(document.getElementById("about").getBoundingClientRect().top));
  await expect.poll(aboutOffset, { timeout: 15_000 }).toBeLessThan(2);
  await rail.evaluate((el) => {
    const travel = el.offsetHeight - el.firstElementChild.offsetHeight;
    window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top + travel * 0.93, behavior: "instant" });
  });
  const edge = page.locator(".ticket-pass[data-active] .ticket-edge");
  await expect(edge).toBeVisible();
  await expect.poll(() => edge.evaluate((el) => Number(el.style.getPropertyValue("--edge-sweep")))).toBeGreaterThan(0);
  // An inherited value would restyle every calendar day and repository row per frame.
  expect(await page.locator(".ticket-pass").evaluate((el) => el.style.getPropertyValue("--edge-sweep"))).toBe("");
});

test("About's lanyard sets up during a pause at the hero, long before About is near", async ({ page }) => {
  await page.goto("/");
  await dismissConsentIfShown(page, 6000);
  // Its WebGL context, environment and programs are prepared while nobody is
  // scrolling, so none of that work lands in the scroll towards About.
  await expect(page.locator("#about .lanyard-canvas")).toHaveCount(1, { timeout: 15_000 });
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  const distance = await page.locator("#about .folio-badge-stage").evaluate((el) => el.getBoundingClientRect().top - window.innerHeight);
  expect(distance).toBeGreaterThan(520); // beyond the distance trigger
});

test("no WebGL draws from offscreen canvases (at hero, after all stages)", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(8000);
  await dismissConsentIfShown(page, 4000);
  await scrollToId(page, "projects");
  await page.waitForTimeout(3000);
  // The desk at rest is static and draws only when something changes: scroll it.
  const before = await page.evaluate(() => window.__draws);
  for (let i = 0; i < 12; i++) {
    await page.evaluate((dy) => window.scrollBy(0, dy), i % 2 ? -24 : 24);
    await page.waitForTimeout(70);
  }
  expect((await page.evaluate(() => window.__draws)) - before).toBeGreaterThan(5); // visible scene renders
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1500);
  // The hero's own neon heading may animate; every scene below it must be idle.
  expect(await offscreenDrawsDuring(page, 2000)).toEqual([]);
});

test("About holo card in/out cycling does not grow WebGL contexts or evict the project scene", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(8000);
  await dismissConsentIfShown(page, 4000);
  await scrollToId(page, "projects");
  await page.waitForTimeout(2500);
  const liveContexts = () => page.evaluate(() => (window.__glList || []).filter((gl) => !gl.isContextLost()).length);
  const warnings = [];
  page.on("console", (m) => { if (/Too many active WebGL contexts/i.test(m.text())) warnings.push(m.text()); });
  const cycle = async () => {
    await scrollToId(page, "about");
    await page.evaluate(() => window.scrollBy(0, 900));
    await page.waitForTimeout(700);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(500);
  };
  // The first visits mount About's scenes (lanyard, dither veil, then the holo
  // card once its chunk arrives) once each.
  const holo = page.locator("#about .holo-card[data-ready]");
  for (let i = 0; i < 6 && (await holo.count()) === 0; i++) await cycle();
  await expect(holo).toHaveCount(1);
  const baseline = await liveContexts();
  for (let i = 0; i < 10; i++) await cycle();
  // Each scene keeps its single context (it stops drawing offscreen): cycling
  // adds none, and Chrome never has to evict one.
  await expect(page.locator("#about .holo-card[data-ready]")).toHaveCount(1);
  expect(await liveContexts()).toBe(baseline);
  expect(warnings).toEqual([]);
  await scrollToId(page, "projects");
  await page.waitForTimeout(1500);
  const lost = await page.evaluate(() => {
    const c = document.querySelector(".archive-desk canvas");
    const gl = c && (c.getContext("webgl2") || c.getContext("webgl"));
    return gl ? gl.isContextLost() : "no-canvas";
  });
  expect(lost).toBe(false);
});

test("rapid disk selections settle on one project; the choice survives scrolling away", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(8000);
  await dismissConsentIfShown(page, 4000);
  await scrollToId(page, "projects");
  await expect(page.locator(".archive-desk[data-painted]")).toHaveCount(1, { timeout: 20_000 });
  const disks = page.getByRole("group", { name: "Select a project disk" }).getByRole("button");
  await disks.nth(1).click();
  await disks.nth(3).click();
  await page.waitForTimeout(1200);
  const state = () => page.evaluate(() => ({
    title: document.querySelector(".work-copy h3").textContent,
    pressed: document.querySelector(".disk-rack [aria-pressed=true] .bay-label").textContent,
    screen: document.querySelector(".crt-position").getAttribute("aria-label"),
    href: document.querySelector(".project-action").href,
  }));
  const chosen = await state();
  expect(chosen.title).toBe("ContentChain");
  expect(chosen.pressed).toBe(chosen.title);
  expect(chosen.screen).toContain(chosen.title + " landing-page concept.");
  expect(chosen.href).toBe("https://github.com/KhareV/ContentChain-Public");
  await scrollToId(page, "github");
  await page.waitForTimeout(800);
  await scrollToId(page, "projects");
  await page.waitForTimeout(800);
  expect(await state()).toEqual(chosen);
});

test("idle page settles: few animation callbacks at the hero after load", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(9000);
  await dismissConsentIfShown(page, 3000);
  await page.mouse.move(5, 5);
  await page.waitForTimeout(1500);
  const a = await page.evaluate(() => window.__raf);
  await page.waitForTimeout(3000);
  const perSec = ((await page.evaluate(() => window.__raf)) - a) / 3;
  test.info().annotations.push({ type: "rafPerSec", description: String(perSec) });
  // Baseline: ~185/s (Lenis + Sunflower + offscreen canvases). Lenis (60/s) + framer idle may remain.
  expect(perSec).toBeLessThan(130);
});

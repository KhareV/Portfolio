// The winter intro (the preloader): a scroll-driven walk from the snow field,
// through the blue house and the restaurant, into the service tunnel whose far
// end opens onto the live home page. These tests drive it the way a visitor
// does; the other specs skip it through ./fixtures.mjs.
import { test, expect } from "@playwright/test";
import { mockGithub, IPHONE_UA, dismissConsentIfShown } from "./helpers.mjs";

const INTRO = ".winter-intro";
const READY = '.winter-intro[data-phase="ready"]';
const DOCKED = '.winter-intro[data-phase="docked"]';

const walkOut = async (page) => {
  for (let i = 0; i < 200 && (await page.locator(READY).count()) > 0; i += 1) {
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(60);
  }
  await expect(page.locator(DOCKED)).toHaveCount(1, { timeout: 10_000 });
};

const watchIntroAssets = (page) => {
  const requested = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/intro/")) requested.push(request.url());
  });
  return requested;
};

const collectPageErrors = (page) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
};

const routeProgress = (page) =>
  page.evaluate(() => {
    const bar = document.querySelector(".winter-intro__progress span");
    const match = bar?.style.transform.match(/scaleX\(([\d.]+)\)/);
    return match ? Number(match[1]) : 0;
  });

test.beforeEach(async ({ context }) => {
  await mockGithub(context);
});

test("covers the first paint and starts on the snow field", async ({ page }) => {
  const html = await (await page.request.get("/")).text();
  expect(html).toContain('class="winter-intro"');
  // The loading screen's greeting is in the static HTML, and there is no skip.
  expect(html).toContain("殿下、いらっしゃいませ");
  expect(html).not.toContain("Skip intro");

  const errors = collectPageErrors(page);
  await page.goto("/");
  await expect(page.getByRole("img", { name: "殿下、いらっしゃいませ" })).toBeVisible();
  await expect(page.locator(READY)).toBeVisible({ timeout: 60_000 });
  // The loading screen (snowfall, greeting) is gone once it has faded out.
  await expect(page.locator(".winter-intro__curtain")).toHaveCount(0);
  await expect(page.locator(`${INTRO} canvas`)).toHaveCount(1);
  await expect(page.getByRole("button", { name: /skip/i })).toHaveCount(0);
  await expect(page.locator(".winter-intro__hint")).toHaveText(/scroll to walk in/i);
  // The page underneath stays put while the intro is up.
  expect(await page.evaluate(() => document.body.style.position)).toBe("fixed");
  expect(await routeProgress(page)).toBe(0);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("scrolling walks the route and hands over to the home page", async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto("/");
  await expect(page.locator(READY)).toBeVisible({ timeout: 60_000 });
  await page.mouse.move(720, 450);

  // Scrolling back from the start does nothing; forward advances.
  for (let i = 0; i < 5; i += 1) await page.mouse.wheel(0, -100);
  await page.waitForTimeout(400);
  expect(await routeProgress(page)).toBe(0);
  for (let i = 0; i < 10; i += 1) {
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(40);
  }
  await expect.poll(() => routeProgress(page)).toBeGreaterThan(0.1);
  await expect(page.locator(".winter-intro__hint")).toHaveAttribute("data-hidden", "true");

  // Keep walking at a visitor's pace until the portal has filled the screen.
  for (let i = 0; i < 160 && (await page.locator(READY).count()) > 0; i += 1) {
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(60);
  }
  await expect(page.locator(DOCKED)).toHaveCount(1, { timeout: 10_000 });
  await expect(page.locator(INTRO)).toBeHidden();

  // The arrival leaves nothing behind: the page is at full size, untransformed.
  expect(await page.evaluate(() => document.getElementById("top").style.transform)).toBe("");
  expect(await page.evaluate(() => document.getElementById("top").style.willChange)).toBe("");

  // The page is where the portal showed it: at the top, unlocked, scrollable.
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(await page.evaluate(() => document.body.style.position)).toBe("");
  await expect(page.locator("#hero h1")).toBeVisible();
  await page.waitForTimeout(900);
  for (let i = 0; i < 4; i += 1) {
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(60);
  }
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("the arrival grows the page out of the tunnel and dissolves the walls smoothly", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(READY)).toBeVisible({ timeout: 60_000 });
  await page.mouse.move(720, 450);
  const samples = [];
  for (let i = 0; i < 200 && (await page.locator(READY).count()) > 0; i += 1) {
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(60);
    samples.push(
      await page.evaluate(() => {
        const scale = document.getElementById("top").style.transform.match(/scale\(([\d.]+)\)/);
        const scene = document.querySelector(".winter-intro__scene");
        return {
          scale: scale ? Number(scale[1]) : 1,
          walls: scene ? Number(scene.style.opacity || 1) : 0,
        };
      }),
    );
  }
  // (before the opening exists the page is hidden and left untransformed)
  const first = samples.findIndex((sample) => sample.scale < 1);
  expect(first).toBeGreaterThan(-1);
  const arriving = samples.slice(first);
  expect(arriving.filter((sample) => sample.scale < 1).length).toBeGreaterThan(3);
  // from there the page only grows, and in small steps
  for (let i = 1; i < arriving.length; i += 1) {
    expect(arriving[i].scale).toBeGreaterThanOrEqual(arriving[i - 1].scale - 1e-6);
    expect(arriving[i].scale - arriving[i - 1].scale).toBeLessThan(0.08);
  }
  // the walls fade through intermediate opacities rather than vanishing
  expect(samples.some((sample) => sample.walls > 0.05 && sample.walls < 0.95)).toBe(true);
});

test("the keyboard walks the route too", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(READY)).toBeVisible({ timeout: 60_000 });
  for (let i = 0; i < 80 && (await page.locator(READY).count()) > 0; i += 1) {
    await page.keyboard.press("PageDown");
    await page.waitForTimeout(80);
  }
  await expect(page.locator(DOCKED)).toHaveCount(1, { timeout: 10_000 });
  await expect(page.locator("#hero h1")).toBeVisible();
});

test("scrolling up from the top of the page walks back out through the tunnel", async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto("/");
  await expect(page.locator(READY)).toBeVisible({ timeout: 60_000 });
  await page.mouse.move(720, 450);
  await walkOut(page);
  await dismissConsentIfShown(page, 8_000);
  // Over the hero's backdrop, not a panel that scrolls on its own.
  await page.mouse.move(1380, 600);
  await page.waitForTimeout(800);

  // A fling that only carries the page up to the top does not re-enter.
  for (let i = 0; i < 5; i += 1) {
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(60);
  }
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await page.waitForTimeout(800);
  for (let i = 0; i < 40; i += 1) {
    await page.mouse.wheel(0, -40);
    await page.waitForTimeout(16);
  }
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.locator(DOCKED)).toHaveCount(1);

  // A fresh upward scroll at the top walks back in, and back out again.
  await page.waitForTimeout(500);
  await page.mouse.wheel(0, -100);
  await expect(page.locator(READY)).toBeVisible();
  expect(await page.evaluate(() => document.body.style.position)).toBe("fixed");
  // (the arrival stretch takes twice the scrolling)
  for (let i = 0; i < 30; i += 1) {
    await page.mouse.wheel(0, -100);
    await page.waitForTimeout(60);
  }
  await expect.poll(() => routeProgress(page)).toBeLessThan(0.8);
  await walkOut(page);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  // The keyboard works too.
  await page.waitForTimeout(900);
  await page.keyboard.press("PageUp");
  await expect(page.locator(READY)).toBeVisible();
  expect(errors, errors.join("\n")).toEqual([]);
});

test("the walk back ends once the visitor goes well down the page, freeing the scene", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(READY)).toBeVisible({ timeout: 60_000 });
  await walkOut(page);
  // The sections below the hero mount after the hand-off; go well past it.
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          window.scrollTo(0, window.innerHeight * 4);
          return window.scrollY / window.innerHeight;
        }),
      { timeout: 20_000 },
    )
    .toBeGreaterThan(2.6);
  // The whole intro is gone, not just hidden.
  await expect(page.locator(INTRO)).toHaveCount(0);
  // Back at the top it is not rebuilt, and scrolling up stays on the page.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.mouse.move(1380, 600);
  await page.waitForTimeout(500);
  await page.mouse.wheel(0, -100);
  await page.keyboard.press("PageUp");
  await page.waitForTimeout(1500);
  await expect(page.locator(INTRO)).toHaveCount(0);
  expect(await page.evaluate(() => document.body.style.position)).not.toBe("fixed");
});

test("the session flag the section specs use suppresses the intro before it paints", async ({ browser }) => {
  const context = await browser.newContext({ timezoneId: "Asia/Kolkata" });
  await mockGithub(context);
  await context.addInitScript(() => sessionStorage.setItem("winter-intro:skipped", "1"));
  const page = await context.newPage();
  const requested = watchIntroAssets(page);
  await page.goto("/");
  await page.waitForTimeout(2500);
  await expect(page.locator(INTRO)).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.dataset.intro)).toBe("skip");
  expect(requested, requested.join("\n")).toEqual([]);
  await context.close();
});

test("a background tab during loading still finds the snow field waiting", async ({ page }) => {
  // The tab's visibility, controlled by the test.
  await page.addInitScript(() => {
    window.__visibility = "visible";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => window.__visibility,
    });
  });
  const setVisibility = (state) =>
    page.evaluate((value) => {
      window.__visibility = value;
      document.dispatchEvent(new Event("visibilitychange"));
    }, state);
  // Models that never arrive: the intro stays on its loading screen.
  await page.route(/\/intro\/.*\.glb$/, () => {});
  await page.clock.install();
  await page.goto("/");
  await expect(page.locator('.winter-intro[data-phase="loading"]')).toHaveCount(1);

  // A minute away: no fail-open while nobody is looking.
  await setVisibility("hidden");
  await page.clock.runFor(60_000);
  await expect(page.locator('.winter-intro[data-phase="loading"]')).toHaveCount(1);

  // Back, and still stalled: it gives up only after 20 visible seconds.
  await setVisibility("visible");
  await page.clock.runFor(15_000);
  await expect(page.locator('.winter-intro[data-phase="loading"]')).toHaveCount(1);
  await page.clock.runFor(6_000);
  await expect(page.locator(INTRO)).toHaveCount(0);
});

test("a deep link goes straight to its section without loading the intro", async ({ page }) => {
  const requested = watchIntroAssets(page);
  await page.goto("/#about");
  await page.waitForTimeout(3000);
  await expect(page.locator(INTRO)).toHaveCount(0);
  expect(requested, requested.join("\n")).toEqual([]);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});

for (const [name, options] of Object.entries({
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: IPHONE_UA },
  "reduced motion": { reducedMotion: "reduce" },
})) {
  test(`${name} visitors never see or download the intro`, async ({ browser }) => {
    const context = await browser.newContext({ ...options, timezoneId: "Asia/Kolkata" });
    await mockGithub(context);
    const page = await context.newPage();
    const requested = watchIntroAssets(page);
    await page.goto("/");
    await page.waitForTimeout(3000);
    await expect(page.locator(INTRO)).toHaveCount(0);
    expect(requested, requested.join("\n")).toEqual([]);
    await context.close();
  });
}

import { test, expect } from "@playwright/test";
import { mockGithub, collectErrors, IPHONE_UA } from "./helpers.mjs";

const INTRO = ".chamber";
const START = "#chamber-start";
const READY = '.chamber[data-phase="ready"]';

test.beforeEach(async ({ context }) => mockGithub(context));

const watchIntroAssets = (page) => {
  const requested = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/chamber/")) requested.push(request.url());
  });
  return requested;
};

test("@xbrowser the console fills the view, then reveals the live homepage", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await expect(page.locator(READY + " #stage")).toBeVisible();
  await expect(page.locator(".chamber :is(button:visible,input,video,time,a)")).toHaveCount(0);
  await expect(page.locator("#top")).toHaveJSProperty("inert", true);
  const cue = page.locator(".chamber-scroll");
  await expect(cue).toHaveText("Scroll");
  await expect(cue.locator("svg")).toBeVisible();
  await page.mouse.move(420, 310);
  await page.mouse.wheel(0, 22 * 80);
  const screen = page.locator("#game");
  const logo = page.locator("#wordmark");
  await expect(logo).toBeVisible();
  await expect(cue).toBeHidden();
  await expect(page.locator("#device")).toBeHidden();
  const box = await screen.boundingBox();
  const mark = await logo.boundingBox();
  // The LCD fills up to 90% of the height in whole device pixels per game
  // pixel, aligned to the device grid, so every pixel column is equally wide.
  const ratio = await page.evaluate(() => devicePixelRatio);
  const perPixel = (box.width * ratio) / 240;
  expect(perPixel).toBeCloseTo(Math.round(perPixel), 3);
  expect((box.height * ratio) / 160).toBeCloseTo(perPixel, 3);
  expect(box.height).toBeLessThanOrEqual(page.viewportSize().height * 0.9 + 0.01);
  expect(box.height).toBeGreaterThan(page.viewportSize().height * 0.9 - (160 + 0.01) / ratio);
  expect((box.x * ratio) % 1).toBeCloseTo(0, 3);
  expect((box.y * ratio) % 1).toBeCloseTo(0, 3);
  expect(box.width / box.height).toBeCloseTo(1.5);
  expect(mark.y).toBeGreaterThan(box.y + box.height);
  expect(mark.y + mark.height).toBeLessThan(page.viewportSize().height);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  const start = page.getByRole("button", { name: "Press Start" });
  await expect(start).toBeVisible();
  const cover = page.locator("#chamber-art");
  await expect(cover).toBeVisible();
  const prompt = page.locator("#prompt");
  for (const layer of [screen, cover, prompt]) {
    const scale = layer === screen ? 1 : 2;
    await expect(layer).toHaveJSProperty("width", 240 * scale);
    await expect(layer).toHaveJSProperty("height", 160 * scale);
    await expect(layer).toHaveCSS("image-rendering", "pixelated");
    expect(await layer.boundingBox()).toEqual(box);
  }
  // The title and prompt are separate so blinking reveals the castle beneath.
  for (const [layer, x, y, w, h] of [[cover, 30, 10, 420, 130], [prompt, 160, 220, 164, 21]]) {
    const gold = await layer.evaluate((canvas, region) => {
      const pixels = canvas.getContext("2d").getImageData(...region).data;
      let count = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i] > 200 && pixels[i + 1] > 130 && pixels[i + 2] < 100 && pixels[i + 3] > 180) count++;
      }
      return count;
    }, [x, y, w, h]);
    expect(gold).toBeGreaterThan(layer === cover ? 5000 : 500);
  }
  await expect(prompt).toHaveCSS("animation-name", "chamber-prompt");
  await page.mouse.wheel(0, 150 * 80);
  await expect(start).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(start).toBeHidden();
  await page.keyboard.press("ArrowLeft");
  await expect(logo).toBeHidden();
  await page.mouse.wheel(0, (143 - 15) * 80);
  const home = page.locator("#top");
  await expect(home).toHaveAttribute("data-lcd", "");
  // The portfolio and LCD have different aspect ratios. A percentage wipe
  // on each leaves a horizontal band of the previous frame in the bezel.
  await expect(home).toHaveCSS("clip-path", "none");
  await expect(screen).toHaveCSS("clip-path", "none");
  await expect(screen).toHaveCSS("opacity", "0");
  const from = await home.boundingBox();
  expect(from.width).toBeLessThan(page.viewportSize().width * 0.4);
  await page.keyboard.press("PageDown");
  await expect.poll(async () => (await home.boundingBox()).width).toBeGreaterThan(from.width * 2);
  await page.mouse.wheel(0, 480);
  await expect(page.locator(INTRO)).toHaveCount(0);
  await expect(home).toHaveJSProperty("inert", false);
  await expect(page.locator("#hero")).toBeInViewport();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  expect(errors).toEqual([]);
});

test("the opening ribbons move while the cartridge waits for input", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(READY)).toBeVisible();
  const sample = () =>
    page.locator("#case").evaluate((canvas) => {
      const ctx = canvas.getContext("2d");
      const strip = ctx.getImageData(0, canvas.height * 0.5, canvas.width / 3, canvas.height * 0.3);
      // Sample only the brightly painted foreground on the left of the console.
      let count = 0,
        moment = 0;
      for (let i = 0; i < strip.data.length; i += 16) {
        if (strip.data[i + 2] > 130) {
          count++;
          moment += i;
        }
      }
      return { count, moment };
    });
  const first = await sample();
  expect(first.count).toBeGreaterThan(500);
  await expect.poll(async () => (await sample()).moment).not.toBe(first.moment);
  await expect(page.locator(".chamber-scroll")).toBeVisible();
  await expect(page.locator(START)).toBeHidden();
});

test("one continuous Chamber mix, reactive effects, then a separate opt-in soundtrack", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    window.beds = [];
    window.effects = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) window.beds.push(this);
      else window.effects.push(args[1]);
      return start.apply(this, args);
    };
  });
  await page.goto("/");
  await expect(page.locator(READY + " #stage")).toBeVisible();
  // The score is scheduled without a click. If autoplay is blocked, a
  // gesture anywhere on the console resumes the same audio context.
  await expect.poll(() => page.evaluate(() => window.beds.length)).toBe(2);
  await page.locator("#stage").click();
  await expect
    .poll(() => page.evaluate(() => window.beds.map((node) => node.context.state)))
    .toEqual(["running", "running"]);
  await page.keyboard.press("PageDown");
  await expect.poll(() => page.evaluate(() => window.effects.length)).toBeGreaterThan(0);
  await page.keyboard.press("ArrowDown");
  await expect
    .poll(() =>
      page.evaluate(() => window.effects.some((offset) => offset > 7.57 && offset < 7.59)),
    )
    .toBe(true);
  await expect(page.locator(START)).toBeVisible();
  await page.locator(START).click();
  await expect(page.locator(START)).toBeHidden();
  await page.mouse.wheel(0, 60 * 80);
  await expect(page.locator("#wordmark")).toBeVisible();
  await expect(page.locator("#chamber-art")).toBeHidden();
  await page.keyboard.press("Home");
  await expect(page.locator("#wordmark")).toBeHidden();
  await page.mouse.wheel(0, 145 * 80);
  await expect(page.locator("#top")).toHaveAttribute("data-lcd", "");
  expect(await page.evaluate(() => window.beds.map((node) => node.context.state))).toEqual([
    "running",
    "running",
  ]);
  await expect(page.locator("#music-consent-title")).toHaveCount(0);
  await page.keyboard.press("End");
  await expect.poll(() => page.evaluate(() => window.beds[0].context.state)).toBe("closed");
  await expect(page.locator("#music-consent-title")).toBeVisible();
  const audio = page.locator("audio[data-portfolio-soundtrack]");
  await expect(audio).toHaveJSProperty("paused", true);
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await expect.poll(() => audio.evaluate((el) => el.currentTime)).toBeGreaterThan(0);
  expect(await audio.evaluate((el) => el.currentSrc)).toContain("XXXTENTACION");
  expect(errors).toEqual([]);
});

test("Escape works before decoding finishes", async ({ page }) => {
  await page.route("**/chamber/night.jpg", () => {});
  await page.goto("/");
  await expect(page.locator("#top")).toHaveJSProperty("inert", true);
  await page.keyboard.press("Escape");
  await expect(page.locator(INTRO)).toHaveCount(0);
  await expect(page.locator("#top")).toHaveJSProperty("inert", false);
});

test("without WebGL the canvas version still plays and exits", async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === "webgl" && this.id === "device") return null;
      return getContext.call(this, type, ...args);
    };
  });
  const requests = watchIntroAssets(page);
  await page.goto("/");
  await expect(page.locator(READY)).toHaveAttribute("data-renderer", "canvas");
  expect(requests.some((url) => url.endsWith(".bin"))).toBe(false);
  await page.mouse.wheel(0, 25 * 80);
  await expect(page.locator("#wordmark")).toBeVisible();
  await page.keyboard.press("Home");
  await expect(page.locator(".chamber-scroll")).toBeVisible();
  await page.mouse.wheel(0, 25 * 80);
  await expect(page.locator("#wordmark")).toBeVisible();
  await expect(page.locator(START)).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.locator(START)).toBeHidden();
  await page.mouse.wheel(0, 125 * 80);
  await expect(page.locator("#top")).toHaveAttribute("data-lcd", "");
  await page.keyboard.press("Escape");
  await expect(page.locator(INTRO)).toHaveCount(0);
  await expect(page.locator("#top")).not.toHaveAttribute("data-lcd", "");
});
test("a background tab during loading does not consume the timeout", async ({ page }) => {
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
  // Assets that never arrive: the intro stays on its loading screen.
  await page.route(/\/chamber\/night\.jpg$/, () => {});
  await page.clock.install();
  await page.goto("/");
  await expect(page.locator('.chamber[data-phase="loading"]')).toHaveCount(1);

  // A minute away: no fail-open while nobody is looking.
  await setVisibility("hidden");
  await page.clock.runFor(60_000);
  await expect(page.locator('.chamber[data-phase="loading"]')).toHaveCount(1);

  // Back, and still stalled: it gives up only after 20 visible seconds.
  await setVisibility("visible");
  await page.clock.runFor(15_000);
  await expect(page.locator('.chamber[data-phase="loading"]')).toHaveCount(1);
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
  phone: {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    userAgent: IPHONE_UA,
  },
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

test("scroll during asset loading is applied once the console is ready", async ({ page }) => {
  let release;
  const loading = new Promise((resolve) => {
    release = resolve;
  });
  await page.route("**/chamber/night.jpg", async (route) => {
    await loading;
    await route.continue();
  });
  const pending = page.waitForRequest("**/chamber/night.jpg");
  await page.goto("/");
  await pending;
  await page.mouse.wheel(0, 1600);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  release();
  await expect(page.locator(START)).toBeVisible();
  await expect(page.locator(".chamber-scroll")).toBeHidden();
});

test("automatic play resumes after hiding the tab and a manual pause stays paused", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.simulateHidden = (hidden) => {
      Object.defineProperty(document, "hidden", { value: hidden, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    };
  });
  await page.goto("/");
  await expect(page.locator(READY)).toBeVisible();
  await page.mouse.wheel(0, 1600);
  await page.locator(START).click();
  await expect(page.locator("#chamber-art")).toBeHidden();
  const sample = () => page.locator("#game").evaluate((canvas) => canvas.toDataURL().slice(-800));
  const hide = (hidden) => page.evaluate((value) => window.simulateHidden(value), hidden);
  await hide(true);
  const suspended = await sample();
  await page.waitForTimeout(350);
  expect(await sample()).toBe(suspended);
  await hide(false);
  await expect.poll(sample).not.toBe(suspended);
  await page.keyboard.press("Space");
  const paused = await sample();
  await hide(true);
  await hide(false);
  await page.waitForTimeout(350);
  expect(await sample()).toBe(paused);
});

test("context loss keeps the current LCD and hands off to the canvas console", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await expect(page.locator(READY)).toBeVisible();
  test.skip(
    (await page.locator(INTRO).getAttribute("data-renderer")) !== "webgl",
    "WebGL unavailable",
  );
  await page.mouse.wheel(0, 1600);
  await expect(page.locator(START)).toBeVisible();
  await expect(page.locator("#device")).toHaveJSProperty("width", 1);
  await page
    .locator("#device")
    .evaluate((canvas) =>
      canvas.getContext("webgl").getExtension("WEBGL_lose_context").loseContext(),
    );
  await expect(page.locator(INTRO)).toHaveAttribute("data-renderer", "canvas");
  await expect(page.locator(START)).toBeVisible();
  await page.keyboard.press("Enter");
  await page.mouse.wheel(0, 125 * 80);
  await expect(page.locator("#top")).toHaveAttribute("data-lcd", "");
  await page.keyboard.press("End");
  await expect(page.locator(INTRO)).toHaveCount(0);
  expect(errors).toEqual([]);
});

// Fractional scale factors make some game pixels a device pixel wider than
// others, and those columns shimmer whenever the camera moves.
for (const [width, height, ratio] of [
  [1280, 720, 1.25],
  [1920, 1080, 1],
  [1024, 1366, 2],
  [1512, 982, 2],
]) {
  test(`the LCD holds a whole-pixel grid at ${width}×${height} @${ratio}x`, async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: ratio,
      timezoneId: "Asia/Kolkata",
    });
    await mockGithub(context);
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator(READY + " #stage")).toBeVisible();
    await page.mouse.move(width / 3, height / 3);
    // Headless Chromium at 2x can stop short of the title on one wheel
    // (also before this grid change); keep scrolling like a visitor would.
    await expect(async () => {
      await page.mouse.wheel(0, 22 * 80);
      await expect(page.locator(START)).toBeVisible({ timeout: 4000 });
    }).toPass({ timeout: 40_000 });
    const box = await page.locator("#game").boundingBox();
    const perPixel = (box.width * ratio) / 240;
    expect(perPixel).toBeGreaterThanOrEqual(1);
    expect(perPixel).toBeCloseTo(Math.round(perPixel), 3);
    expect((box.height * ratio) / 160).toBeCloseTo(perPixel, 3);
    expect(box.height).toBeLessThanOrEqual(height * 0.9 + 0.01);
    expect(box.width).toBeLessThanOrEqual(width * 0.96 + 0.01);
    expect(Math.abs(box.x * ratio - Math.round(box.x * ratio))).toBeLessThan(0.02);
    expect(Math.abs(box.y * ratio - Math.round(box.y * ratio))).toBeLessThan(0.02);
    await context.close();
  });
}

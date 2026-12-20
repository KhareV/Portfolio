import { test, expect } from "@playwright/test";
import { mockGithub, collectErrors, IPHONE_UA } from "./helpers.mjs";

const INTRO = ".chamber";
const START = "#chamber-start";
const READY = '.chamber[data-phase="ready"]';

test.beforeEach(async ({ context }) => mockGithub(context));

async function clearPath(page) {
  for (const remaining of [3, 2, 1]) {
    await expect(page.locator("#game")).toHaveAccessibleName(
      new RegExp(`Press X or click to cast. ${remaining} snakes? left`),
    );
    await page.keyboard.press("x");
    await expect(page.locator("#game")).toHaveAccessibleName(/^Collected the /);
    // A fresh input starts each leg after a cast.
    await page.keyboard.press("PageDown");
  }
  // Seek from the end of the passage to the portfolio transition.
  for (let i = 0; i < 15; i++) await page.keyboard.press("PageDown");
  await page.keyboard.press("ArrowRight"); // Five seconds for the reunion.
}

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
  expect(box.height).toBeCloseTo(page.viewportSize().height * 0.9, 0);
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
  await clearPath(page);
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

test("Enter starts the theme even while the battle track is loading", async ({ page }) => {
  await page.addInitScript(() => {
    window.loops = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) window.loops.push(this);
      return start.apply(this, args);
    };
  });
  let release;
  const pending = new Promise((resolve) => { release = resolve; });
  await page.route("**/chamber/gringott-dungeon.mp3", async (route) => {
    await pending;
    await route.continue();
  });
  try {
    await page.goto("/");
    await expect(page.locator(READY)).toBeVisible();
    await expect(page.locator("#chamber-sound, .chamber-meter")).toHaveCount(0);
    await page.mouse.wheel(0, 1600);
    await expect(page.locator(START)).toBeVisible();
    expect(await page.evaluate(() => window.loops.length)).toBe(0);
    await page.keyboard.press("Enter");
    await expect.poll(() => page.evaluate(() => window.loops.length)).toBe(1);
    expect(await page.evaluate(() => window.loops[0].buffer.duration)).toBeCloseTo(132.6, 0);
    await expect.poll(() => page.evaluate(() => window.loops[0].context.currentTime)).toBeGreaterThan(0.1);
  } finally {
    release();
  }
});

test("the doorway crossfades Chamber music before the separate opt-in soundtrack", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    window.beds = [];
    window.effects = [];
    window.shortClips = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) window.beds.push(this);
      else {
        window.effects.push(args[1]);
        if (this.buffer.duration < 1) window.shortClips.push(Math.round(this.buffer.duration * 1000));
      }
      return start.apply(this, args);
    };
  });
  await page.goto("/");
  await expect(page.locator(READY + " #stage")).toBeVisible();
  await page.locator("#stage").click();
  await page.keyboard.press("PageDown");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(START)).toBeVisible();
  expect(await page.evaluate(() => [window.beds.length, window.effects.length])).toEqual([0, 0]);
  await page.locator(START).click();
  await expect(page.locator(START)).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.beds.map((node) => node.context.state))).toEqual(["running"]);
  expect(await page.evaluate(() => window.beds[0].loopEnd)).toBeCloseTo(await page.evaluate(() => window.beds[0].buffer.duration), 3);
  await page.mouse.wheel(0, 60 * 80);
  await expect(page.locator("#wordmark")).toBeVisible();
  await expect(page.locator("#chamber-art")).toBeHidden();
  await page.keyboard.press("Home");
  await expect(page.locator("#wordmark")).toBeHidden();
  await page.mouse.wheel(0, 145 * 80);
  await clearPath(page);
  await expect(page.locator("#top")).toHaveAttribute("data-lcd", "");
  expect(await page.evaluate(() => window.beds.map((node) => node.context.state))).toEqual(["running", "running"]);
  const lengths = await page.evaluate(() => window.beds.map((node) => node.buffer.duration));
  expect(lengths[0]).toBeCloseTo(132.6, 0);
  expect(lengths[1]).toBeCloseTo(84.2, 0);
  // Confirm the recorded charge and release played, including when
  // the synthetic fallback would also have started at offset zero.
  expect(await page.evaluate(() => window.shortClips)).toEqual(expect.arrayContaining([480, 780]));
  await expect(page.locator("#music-consent-title")).toHaveCount(0);
  await page.keyboard.press("End");
  await expect.poll(() => page.evaluate(() => window.beds[0].context.state)).toBe("closed");
  await expect(page.locator("#music-consent-title")).toBeVisible();
  const audio = page.locator("audio[data-portfolio-soundtrack]");
  await expect(audio).toHaveJSProperty("paused", true);
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await expect.poll(() => audio.evaluate((el) => el.currentTime)).toBeGreaterThan(0);
  expect(await audio.evaluate((el) => el.currentSrc)).toContain("sana-morette-ne-ente.mp3");
  expect(await audio.evaluate((el) => el.volume)).toBeLessThan(1);
  await expect.poll(() => audio.evaluate((el) => el.volume)).toBe(1);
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
  await clearPath(page);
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
  await clearPath(page);
  await expect(page.locator("#top")).toHaveAttribute("data-lcd", "");
  await page.keyboard.press("End");
  await expect(page.locator(INTRO)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("all three patrols block the gate, blink on impact and drop loot before the fight", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await expect(page.locator(READY)).toBeVisible();
  await page.mouse.wheel(0, 1600);
  await expect(page.locator(START)).toBeVisible();
  // Freeze the clock at the title. Each seek renders the actual production
  // frame, including its depth queue, without relying on wall-clock speed.
  const now = new Date("2026-01-01T00:00:00Z");
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(+now + 1000));
  await page.keyboard.press("Enter");
  const game = page.locator("#game");
  const count = (rgb, bounds = [0, 0, 240, 160]) =>
    game.evaluate((canvas, { rgb: [r, g, b], bounds }) => {
      const pixels = canvas.getContext("2d").getImageData(...bounds).data;
      let n = 0;
      for (let i = 0; i < pixels.length; i += 4)
        if (pixels[i] === r && pixels[i + 1] === g && pixels[i + 2] === b) n++;
      return n;
    }, { rgb, bounds });
  expect(await game.evaluate((canvas) => canvas.getContext("2d").imageSmoothingEnabled)).toBe(false);
  const snakeOutline = [10, 17, 25];
  const stone = [77, 83, 75];
  const bolts = [233, 96, 46];
  const first = [140, 24, 65, 63];
  await page.clock.fastForward(5900);
  const health = [22, 3, 143, 17];
  const full = await count(bolts, health);
  expect(full).toBeGreaterThan(100);
  const headPixels = () => game.evaluate((canvas, first) => {
    const pixels = canvas.getContext("2d").getImageData(...first).data;
    const coords = [];
    for (let i = 0; i < pixels.length; i += 4)
      if (pixels[i] === 10 && pixels[i + 1] === 17 && pixels[i + 2] === 25) coords.push(i);
    return coords;
  }, first);
  const initial = await headPixels();
  expect(initial.length).toBeGreaterThan(20);
  await page.clock.fastForward(8000);
  expect(await headPixels()).not.toEqual(initial);
  expect(await count(snakeOutline, first)).toBeGreaterThan(20);
  await expect(game).toHaveAccessibleName(/3 snakes left/);
  await page.keyboard.press("x");
  await page.clock.fastForward(470);
  expect(await count([247, 255, 249], first)).toBeGreaterThan(70);
  await page.clock.fastForward(140);
  expect(await count([247, 255, 249], first)).toBe(0);
  expect(await count(snakeOutline, first)).toBe(0);
  await page.clock.fastForward(100);
  expect(await count(snakeOutline, first)).toBeGreaterThan(20);
  await page.clock.fastForward(310);
  const pot = [228, 137, 37];
  expect(await count(pot, first)).toBeGreaterThan(0);
  expect(await count(snakeOutline, first)).toBe(0);
  await page.clock.fastForward(600);
  await expect(game).toHaveAccessibleName("Collected the cauldron.");
  expect(await count(pot)).toBe(0);

  // A cast ends autoplay. Only explicit input starts another leg.
  const bounds = await game.boundingBox();
  await page.clock.fastForward(50000);
  await expect(game).toHaveAccessibleName("Collected the cauldron.");
  await page.keyboard.press("Space");
  await page.clock.fastForward(5000);
  await expect(game).toHaveAccessibleName(/2 snakes left/);
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.clock.fastForward(1020);
  expect(await count([113, 107, 250])).toBeGreaterThan(0);
  await page.clock.fastForward(600);
  await expect(game).toHaveAccessibleName("Collected the potion.");
  expect(await count([113, 107, 250])).toBe(0);
  await page.keyboard.press("Space");
  await page.clock.fastForward(6000);
  await expect(game).toHaveAccessibleName(/1 snake left/);
  await page.keyboard.press("x");
  await page.clock.fastForward(1620);
  expect(await count(snakeOutline)).toBe(0);
  expect(await count(bolts, health)).toBe(full);
  await expect(game).toHaveAccessibleName("Collected the coin.");
  await page.keyboard.press("Space");
  // Measure the orbit at the wand, independently of the orange gauge column.
  const chargeWidth = () => game.evaluate((canvas) => {
    const pixels = canvas.getContext("2d").getImageData(0, 25, 201, 120).data;
    const xs = [];
    for (let i = 0; i < pixels.length; i += 4)
      if (pixels[i] === 255 && pixels[i + 1] === 227 && pixels[i + 2] === 141)
        xs.push((i / 4) % 201);
    return Math.max(...xs) - Math.min(...xs);
  });
  const level = () => count([255, 177, 33], [228, 28, 5, 46]);
  // Riddle’s explanation stays up for all three portrait performances.
  await page.clock.fastForward(34000); // 66.22
  const inkRows = () => Promise.all([95, 105, 115, 125, 135].map((y) =>
    count([255, 250, 240], [51, y, 176, 9]),
  ));
  expect(await count([255, 213, 130], [51, 83, 100, 9])).toBeGreaterThan(50);
  const paragraph = await inkRows();
  expect(Math.min(...paragraph)).toBeGreaterThan(50);
  await page.clock.fastForward(3400); // 69.62, formerly a gap between boxes
  expect(await inkRows()).toEqual(paragraph);
  await page.clock.fastForward(4500); // 74.12, final sentence
  expect(await inkRows()).toEqual(paragraph);

  // The second row of the anagram appears only after Tom says his name.
  await page.clock.fastForward(19130); // 93.25
  const answer = [51, 136, 170, 9], ink = [255, 250, 240];
  expect(await count(ink, answer)).toBe(0);
  await page.clock.fastForward(1100);
  expect(await count(ink, answer)).toBeGreaterThan(50);
  await page.clock.fastForward(23530); // 117.88, scene time 77.88
  const small = await chargeWidth();
  expect(small).toBeGreaterThan(0);
  expect(await level()).toBeLessThan(22);
  await page.clock.fastForward(600);
  expect(await level()).toBe(45);
  expect(await chargeWidth()).toBeGreaterThan(small + 6);
  await page.clock.fastForward(2020);
  // The first spike crosses the upper lane, then breaks into rubble on
  // the flagstones. Check both regions before the next stone arrives here.
  const air = [30, 24, 60, 50], floor = [30, 79, 60, 31];
  expect(await count(stone, air)).toBeGreaterThan(20);
  expect(await count(stone, floor)).toBe(0);
  await page.clock.fastForward(350);
  expect(await count(stone, air)).toBe(0);
  expect(await count(stone, floor)).toBeGreaterThan(5);
  const avatar = page.locator("#chamber-avatar");
  const sickRobe = [15, 34, 23];
  await page.clock.fastForward(10400); // 91.25, just before the first direct hit
  await expect(avatar).toHaveCSS("filter", "none");
  await page.clock.fastForward(470);
  await expect(avatar).toHaveCSS("opacity", "1");
  await expect(avatar).toHaveCSS("filter", "hue-rotate(60deg)");
  expect(await count(sickRobe)).toBeGreaterThan(30);
  await page.clock.fastForward(2280);
  await expect(avatar).toHaveCSS("filter", "none");
  expect(await count(sickRobe)).toBe(0);
  expect(await count(stone)).toBe(0);
  expect(await count(bolts, health)).toBeLessThan(full);
  await page.clock.fastForward(7750);
  expect(await count(sickRobe)).toBeGreaterThan(30);
  await page.clock.fastForward(2350);
  expect(await count(sickRobe)).toBe(0);

  // Tom stays on his mark while the hem dissolves, then flecks reach the diary.
  const tom = [245, 214, 181], dust = [128, 113, 160], head = [126, 20, 20, 15];
  await page.clock.fastForward(10900);
  expect(await count(tom, head)).toBeGreaterThan(0);
  await page.clock.fastForward(730);
  expect(await count(tom, head)).toBeGreaterThan(0);
  expect(await count(dust, [88, 35, 58, 28])).toBeGreaterThan(10);
  await page.clock.fastForward(1410);
  expect(await count(tom, head)).toBe(0);
  expect(await count(dust, [50, 35, 40, 29])).toBeGreaterThan(0);
  await page.clock.fastForward(660);
  expect(await count(dust, [0, 0, 240, 104])).toBe(0);

  // The siblings meet at the threshold only after Harry comforts Ginny.
  const jumper = [153, 32, 27], portrait = page.locator("#chamber-face");
  await page.clock.fastForward(18000); // scene time 125.8
  expect(await count(jumper)).toBe(0);
  await page.clock.fastForward(2000); // 127.8, Ron runs in from the right
  await expect(portrait).toBeHidden();
  expect(await count(jumper, [171, 38, 36, 48])).toBeGreaterThan(10);
  await page.clock.fastForward(1200); // 129.0, Ron speaks
  await expect(portrait).toBeVisible();
  expect(await portrait.evaluate((canvas) =>
    Array.from(canvas.getContext("2d").getImageData(0, 0, 1, 1).data),
  )).toEqual([43, 68, 139, 255]);
  expect(await count(jumper, [133, 45, 20, 40])).toBeGreaterThan(10);
  await page.clock.fastForward(2700); // 131.7, hug
  await expect(portrait).toBeHidden();
  expect(await count(jumper, [122, 50, 13, 23])).toBeGreaterThan(5);
  await page.clock.fastForward(3300); // 135, all three at the exit
  expect(await count(jumper, [128, 72, 20, 43])).toBeGreaterThan(10);
  await page.clock.fastForward(1100); // The walk continues as the camera pulls back.
  expect(await count(jumper, [127, 107, 20, 34])).toBeGreaterThan(10);
  await page.clock.fastForward(3700);
  expect(await count(jumper)).toBe(0);
  expect(errors).toEqual([]);
});

test("the path responds to fresh scroll after impact without walking to loot", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await expect(page.locator(READY)).toBeVisible();
  await page.mouse.wheel(0, 1600);
  await expect(page.locator(START)).toBeVisible();
  const now = new Date("2026-01-01T00:00:00Z");
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(+now + 1000));
  await page.keyboard.press("Enter");
  const game = page.locator("#game");
  // Record the actual translation of the passage, independent of the animated
  // water, torches, snakes and HUD that also change while the camera is held.
  await game.evaluate((canvas) => {
    const ctx = canvas.getContext("2d");
    const draw = ctx.drawImage;
    window.cameraFrames = [];
    ctx.drawImage = function (...args) {
      if (args[1] === -160 && args[2] === -16) {
        const { e, f } = this.getTransform();
        window.cameraFrames.push([e, f]);
      }
      return draw.apply(this, args);
    };
  });
  const wheel = () => game.evaluate((canvas) => {
    canvas.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: 8000 }));
  });
  const camera = () => page.evaluate(() => window.cameraFrames.at(-1));
  await wheel();
  await page.clock.runFor(1300);
  await expect(game).toHaveAccessibleName(/3 snakes left/);
  await page.evaluate(() => { window.cameraFrames.length = 0; });
  for (const item of ["cauldron", "potion", "coin"]) {
    await page.clock.runFor(40);
    const stop = await camera();
    await wheel();
    await page.clock.runFor(200);
    expect(await camera()).toEqual(stop);
    await page.keyboard.press("x");
    for (let i = 0; i < 3; i++) {
      await wheel();
      await page.clock.runFor(100);
    }
    await page.clock.runFor(150);
    expect(await camera()).toEqual(stop);
    if (item !== "cauldron") {
      await page.clock.runFor(1700);
      await expect(game).toHaveAccessibleName(`Collected the ${item}.`);
      expect(await camera()).toEqual(stop);
    }
    // One new gesture is enough, even during the first drop's bounce.
    await wheel();
    await page.clock.runFor(200);
    expect(await camera()).not.toEqual(stop);
    if (item === "cauldron") await page.clock.runFor(450);
    if (item === "potion") await page.clock.runFor(950);
    if (item === "cauldron") await expect(game).toHaveAccessibleName(/2 snakes left/);
    if (item === "potion") await expect(game).toHaveAccessibleName(/1 snake left/);
  }
  const largestStep = await page.evaluate(() => Math.max(...window.cameraFrames.slice(1).map(
    ([x, y], i) => Math.hypot(x - window.cameraFrames[i][0], y - window.cameraFrames[i][1]),
  )));
  expect(largestStep).toBeLessThan(6);
  expect(errors).toEqual([]);
});

// Frame pacing and pixel grid of the Chamber story while it plays.
// Run against a production server:
//   node scripts/measure-chamber-play.mjs http://localhost:3600 [runs] > play.json
// Headless Chromium on the real GPU (Metal on macOS), 1440 × 900 at 2x.
import { chromium } from "@playwright/test";

const [url, runs = "3"] = process.argv.slice(2);
if (!url) throw new Error("Supply a production URL");

function instrument() {
  const sample = (window.sample = { frames: [], tasks: [], recording: false });
  new PerformanceObserver((list) => {
    for (const { startTime, duration } of list.getEntries())
      if (sample.recording) sample.tasks.push({ startTime, duration });
  }).observe({ type: "longtask" });
  function frame(t) {
    if (sample.recording) sample.frames.push(t);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function stats(frames, tasks) {
  const gaps = frames.slice(1).map((t, i) => t - frames[i]).sort((a, b) => a - b);
  const at = (q) => gaps[Math.min(gaps.length - 1, Math.floor(q * gaps.length))];
  const median = at(0.5);
  return {
    frames: frames.length,
    medianMs: +median.toFixed(2),
    p95Ms: +at(0.95).toFixed(2),
    p99Ms: +at(0.99).toFixed(2),
    worstMs: +gaps.at(-1).toFixed(2),
    // A frame took at least one extra vsync.
    dropped: gaps.filter((g) => g > median * 1.5).length,
    longTasks: tasks.length,
    blockingMs: +tasks.reduce((s, t) => s + Math.max(0, t.duration - 50), 0).toFixed(1),
  };
}

async function segment(page, seconds) {
  await page.evaluate(() => {
    window.sample.frames = [];
    window.sample.tasks = [];
    window.sample.recording = true;
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  const before = await cdp.send("Performance.getMetrics");
  await page.waitForTimeout(seconds * 1000);
  const after = await cdp.send("Performance.getMetrics");
  const { frames, tasks } = await page.evaluate(() => {
    window.sample.recording = false;
    return window.sample;
  });
  const metric = (m, name) => m.metrics.find((x) => x.name === name).value;
  const busy = metric(after, "TaskDuration") - metric(before, "TaskDuration");
  const script = metric(after, "ScriptDuration") - metric(before, "ScriptDuration");
  return {
    ...stats(frames, tasks),
    mainThreadBusyPct: +((100 * busy) / seconds).toFixed(1),
    scriptPct: +((100 * script) / seconds).toFixed(1),
  };
}

async function measure(browser) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    timezoneId: "Asia/Kolkata",
  });
  await context.route("https://api.github.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: "[]" }),
  );
  const page = await context.newPage();
  // Surface page errors on stderr so a broken intro fails loudly.
  page.on("pageerror", (e) => console.error("pageerror:", e.message));
  page.on("console", (m) => m.type() === "error" || m.type() === "warning" ? console.error(m.type() + ":", m.text()) : 0);
  await page.addInitScript(instrument);
  await page.goto(url);
  await page.waitForSelector('.chamber[data-phase="ready"]', { timeout: 60000 });
  await page.mouse.move(420, 310);
  // Keep scrolling until the title waits for Start.
  for (let i = 0; i < 10 && (await page.locator("#chamber-start").isHidden()); i++) {
    await page.mouse.wheel(0, 22 * 80);
    await page.waitForTimeout(2500);
  }
  await page.waitForSelector("#chamber-start:not([hidden])", { timeout: 20000 });
  await page.waitForTimeout(800);
  await page.click("#chamber-start");
  // Cavern walk, the cut and the first exchange.
  const walk = await segment(page, 14);
  // Jump into the fight and play through several spells and bites.
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(1500);
  await page.keyboard.press("Space");
  const fight = await segment(page, 14);
  const grid = await page.evaluate(() => {
    const box = document.getElementById("game").getBoundingClientRect();
    const r = devicePixelRatio;
    return {
      ratio: r,
      cssWidth: box.width,
      devicePerGamePixel: +((box.width * r) / 240).toFixed(4),
      leftDevice: +(box.left * r).toFixed(3),
      topDevice: +(box.top * r).toFixed(3),
    };
  });
  await context.close();
  return { walk, fight, grid };
}

const browser = await chromium.launch({
  headless: true,
  args: process.platform === "darwin" ? ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] : [],
});
const results = [];
for (let i = 0; i < Number(runs); i++) results.push(await measure(browser));
await browser.close();
console.log(JSON.stringify(results, null, 1));

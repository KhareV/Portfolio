// Run against production servers with warm Next image caches, e.g.
// node scripts/measure-chamber.mjs http://localhost:3600 http://localhost:3601 > results.json
// Use a fresh context for each pair of cold/warm visits. No request routing:
// intercepting requests in Playwright would disable the browser's HTTP cache.
import { chromium } from "@playwright/test";

const urls = process.argv.slice(2);
if (!urls.length) throw new Error("Supply at least one production URL");

function instrument() {
  const sample = window.sample = { frames: [], tasks: [] };
  new PerformanceObserver(list => {
    for (const { startTime, duration } of list.getEntries()) {
      sample.tasks.push({ startTime, duration });
    }
  }).observe({ type: "longtask" });
  const watch = new MutationObserver(() => {
    if (!sample.ready && document.querySelector('.chamber[data-phase="ready"]')) {
      sample.ready = performance.now();
    }
    if (document.querySelector("#chamber-start:not([hidden])")) {
      sample.title = performance.now();
      watch.disconnect();
    }
  });
  watch.observe(document, { subtree: true, attributes: true, attributeFilter: ["data-phase", "hidden"] });
  addEventListener("wheel", () => { sample.wheel = performance.now(); }, { capture: true, once: true });
  function frame(t) {
    if (sample.wheel) sample.frames.push(t);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

async function measure(browser, url, run) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, timezoneId: "Asia/Kolkata" });
  try {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false, latency: 40, downloadThroughput: 1_250_000, uploadThroughput: 1_250_000,
    });
    await page.addInitScript(instrument);
    const results = [];
    for (const visit of ["cold", "warm"]) {
      if (visit === "cold") await page.goto(url);
      else await page.reload();
      await page.waitForFunction(() => window.sample.ready, null, { timeout: 21_000 });
      if (await page.locator(".chamber").getAttribute("data-renderer") !== "webgl") {
        throw new Error("WebGL unavailable. A canvas fallback would change the comparison.");
      }
      await page.waitForTimeout(150);
      if (visit === "warm") {
        await page.mouse.wheel(0, 1600);
        await page.waitForFunction(() => window.sample.title);
        await page.keyboard.press("Enter");
        await page.waitForTimeout(800);
      }
      const data = await page.evaluate(() => {
        const assets = performance.getEntriesByType("resource").filter(e => e.name.includes("/chamber/"));
        return { ...window.sample, chamberBytes: assets.reduce((sum, e) => sum + e.transferSize, 0) };
      });
      const intervals = data.frames.slice(1).map((t, i) => t - data.frames[i]).sort((a, b) => a - b);
      results.push({
        url, run, visit, readyMs: Math.round(data.ready),
        blockingMs: data.tasks.filter(t => t.startTime < data.ready)
          .reduce((sum, t) => sum + Math.max(0, t.duration - 50), 0),
        chamberBytes: data.chamberBytes,
        ...(visit === "warm" && {
          zoomMs: Math.round(data.title - data.wheel),
          p95FrameMs: intervals[Math.ceil(intervals.length * 0.95) - 1],
          over25Ms: intervals.filter(t => t > 25).length,
        }),
        raw: data,
      });
    }
    return results;
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch({
  args: process.platform === "darwin" ? ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] : [],
});
try {
  const results = [];
  for (let run = 1; run <= 5; run++) {
    for (const url of run % 2 ? urls : [...urls].reverse()) {
      const pair = await measure(browser, url, run);
      results.push(...pair);
      console.error(run, url, "cold / warm (ms)", ...pair.map(row => row.readyMs));
    }
  }
  console.log(JSON.stringify({ chromium: browser.version(), results }, null, 2));
} finally {
  await browser.close();
}

// P-01/P-02/P-03/P-20: a failed third-party or asset request must never replace the whole portfolio.
import { test, expect } from "@playwright/test";
import { mockGithub, collectErrors, dismissConsentIfShown, scrollToId } from "./helpers.mjs";

const SECTIONS = ["hero", "about", "projects", "contact", "work"];

async function expectPageIntact(page) {
  for (const id of SECTIONS) await expect(page.locator(`#${id}`)).toHaveCount(1);
  await expect(page.getByText("Application error")).toHaveCount(0);
  await expect(page.getByText(/Something went wrong while loading this page/)).toHaveCount(0);
  // the rest of the page still has its content (not just empty section ids)
  await expect(page.locator("#contact form")).toHaveCount(1);
  await expect(page.locator("#hero h1")).toHaveCount(1);
}

const faults = [
  ["studio HDR 404", /\.hdr(\?|$)/],
  ["computer.glb 404", /computer\.glb/],
  ["developer.glb 404", /developer\.glb/],
  ["avatar animation 404", /\/models\/animations\//],
  ["draco decoder 404", /draco_(decoder|wasm_wrapper)/],
  ["project video 404", /\.mp4(\?|$)/],
];

for (const [name, pattern] of faults) {
  test(`fault isolation: ${name}`, async ({ page, context }) => {
    await mockGithub(context);
    await context.route(pattern, (route) => route.fulfill({ status: 404, body: "missing" }));
    const errors = collectErrors(page);
    await page.goto("/");
    await page.waitForTimeout(7000);
    await dismissConsentIfShown(page, 4000);
    for (const id of ["projects", "work"]) {
      await scrollToId(page, id);
      await page.waitForTimeout(2500);
    }
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(2500);
    await expectPageIntact(page);
    // the injected fault may log errors, but must not unmount the app
    test.info().annotations.push({ type: "errors", description: errors.slice(0, 3).join(" | ") });
  });
}

test("fault isolation: Chromastone keeps dancing on film when the GLB fails", async ({ page, context }) => {
  await mockGithub(context);
  await context.route("**/cocoon/chromastone.glb", route => route.fulfill({ status: 404, body: "missing" }));
  await page.goto("/");
  const scene = page.getByRole("group", { name: /^Chromastone in Cocoon/ });
  await scene.waitFor({ state: "attached" });
  await dismissConsentIfShown(page, 5000);
  const [model] = await Promise.all([
    page.waitForResponse("**/cocoon/chromastone.glb"),
    scene.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" })),
  ]);
  expect(model.status()).toBe(404);
  const film = scene.locator("video");
  await expect(film).toBeVisible();
  // The opening film keeps playing in place of the live scene.
  await expect.poll(() => film.evaluate(v => v.currentTime), { timeout: 10_000 }).toBeGreaterThan(0.5);
  await expect(scene.locator("canvas")).toHaveCount(0);
  await expectPageIntact(page);
});

test("fault isolation: all third-party hosts blocked (offline CDN)", async ({ page, context }) => {
  await context.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.abort("blockedbyclient"));
  await page.goto("/");
  await page.waitForTimeout(7000);
  await dismissConsentIfShown(page, 4000);
  await scrollToId(page, "projects");
  await page.waitForTimeout(4000);
  await expectPageIntact(page);
  // healthy path needs no CDN: the project canvas must exist
  await expect(page.locator(".archive-desk canvas")).toHaveCount(1);
  // the Draco-compressed developer model must decode with the self-hosted decoder
  await scrollToId(page, "work");
  await page.waitForTimeout(5000);
  await expect(page.locator("#work canvas")).toHaveCount(1);
  await expect(page.getByText(/preview unavailable/i)).toHaveCount(0);
});

test("GitHub: corrupted localStorage cache does not crash the page", async ({ page, context }) => {
  await mockGithub(context);
  await context.addInitScript(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("github-stats-cache")) localStorage.removeItem(k);
    }
    localStorage.setItem("github-stats-cache-v1", JSON.stringify({ cachedAt: Date.now(), repos: "oops", topRepos: "oops", languages: 5 }));
  });
  await page.goto("/");
  await page.waitForTimeout(6000);
  await expectPageIntact(page);
});

test("GitHub: upstream 500 keeps the dated last-good record without crashing", async ({ page, context }) => {
  await mockGithub(context, { status: 500 });
  await page.goto("/");
  await page.waitForTimeout(6000);
  await expectPageIntact(page);
  await scrollToId(page, "github");
  // The archive falls back to the build-time snapshot and says when it was taken.
  await expect(page.locator(".archive-colophon")).toContainText(/Repository record · \d{1,2} \w{3} \d{4}/);
  await expect(page.locator(".repo-row").first()).toHaveAttribute("href", /github\.com\/KhareV\//);
});

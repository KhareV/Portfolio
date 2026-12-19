import { test, expect, chromium } from "@playwright/test";
import { mockGithub } from "./helpers.mjs";

// Trace screenshots themselves activate the document in Chromium.
test.use({ trace: "off" });

// Playwright's page.evaluate supplies a user gesture. Read the browser state
// via CDP so an assertion cannot activate the very audio it is testing.
for (const [policy, input] of [
  ["document-user-activation-required", "click"],
  ["document-user-activation-required", "tap"],
  ["no-user-gesture-required", "Enter"],
]) {
  const blocked = policy === "document-user-activation-required";
  test.describe(policy + " " + input, () => {
    test("scroll works before a click and audio starts as soon as allowed", async ({ baseURL }) => {
      const browser = await chromium.launch({ args: ["--autoplay-policy=" + policy] });
      try {
        const context = await browser.newContext({ baseURL, hasTouch: input === "tap" });
        await mockGithub(context);
        const page = await context.newPage();
        const cdp = await page.context().newCDPSession(page);
        await page.addInitScript(() => {
          window.loops = [];
          window.cues = 0;
          window.resumeAttempts = 0;
          const resume = AudioContext.prototype.resume;
          AudioContext.prototype.resume = function () {
            window.resumeAttempts++;
            return resume.call(this);
          };
          const start = AudioBufferSourceNode.prototype.start;
          AudioBufferSourceNode.prototype.start = function (...args) {
            if (this.loop) window.loops.push(this);
            else window.cues++;
            return start.apply(this, args);
          };
        });
        const read = async (expression) =>
          (
            await cdp.send("Runtime.evaluate", {
              expression,
              userGesture: false,
              returnByValue: true,
            })
          ).result.value;
        await page.goto("/");
        await expect
          .poll(() => read("document.querySelector('.chamber')?.dataset.phase"))
          .toBe("ready");
        expect(await read("navigator.userActivation.hasBeenActive")).toBe(false);
        const atTitle = () => read("document.querySelector('#chamber-start')?.hidden === false");
        expect(await atTitle()).toBe(false);
        if (!blocked) {
          // A browser that allows playback can still suspend an audio device.
          await expect.poll(() => read("window.loops[0]?.context.state")).toBe("running");
          await read("window.loops[0].context.suspend(); true");
          await expect.poll(() => read("window.loops[0].context.state")).toBe("suspended");
        }
        const beforeScroll = await read("window.resumeAttempts");
        await page.mouse.move(420, 320);
        await page.mouse.wheel(0, 22 * 80);
        await expect
          .poll(() => read("document.querySelector('#lcd').hasAttribute('data-bezel')"))
          .toBe(true);
        expect(await read("window.resumeAttempts")).toBe(beforeScroll + 1);
        await expect.poll(atTitle).toBe(true);
        expect(await read("navigator.userActivation.hasBeenActive")).toBe(false);
        if (blocked) {
          await page.mouse.wheel(0, 80);
          await page.mouse.wheel(0, 80);
          expect(await read("window.resumeAttempts")).toBe(beforeScroll + 1);
          expect(await read("navigator.userActivation.hasBeenActive")).toBe(false);
          expect(await read("window.cues")).toBe(0);
          expect(await atTitle()).toBe(true);
          if (input === "tap") await page.touchscreen.tap(640, 480);
          else await page.mouse.click(640, 480);
        } else {
          expect(await read("window.loops[0].context.state")).toBe("running");
          await page.keyboard.press("Enter");
        }
        await expect
          .poll(() =>
            read(
              "window.loops.filter(node=>node.context.state==='running' && node.context.currentTime>0).length",
            ),
          )
          .toBe(1);
        expect(await atTitle()).toBe(false);
        await expect.poll(() => read("window.cues")).toBeGreaterThanOrEqual(2);
        const initialCues = await read("window.cues");
        await page.mouse.wheel(0, 5 * 80);
        await expect.poll(() => read("window.cues")).toBeGreaterThan(initialCues);
        expect(await atTitle()).toBe(false);
      } finally {
        await browser.close();
      }
    });
  });
}

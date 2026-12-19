import { test, expect } from "./fixtures.mjs";
import { mockGithub } from "./helpers.mjs";

test("homepage music follows keyboard and browser media controls", async ({ page, context }) => {
  await mockGithub(context);
  await page.addInitScript(() => {
    window.actions = {};
    const session = navigator.mediaSession;
    if (session) {
      const register = session.setActionHandler.bind(session);
      session.setActionHandler = (name, callback) => {
        register(name, callback);
        window.actions[name] = callback;
      };
    }
  });
  await page.goto("/");
  const button = page.getByRole("button", { name: "Background music" });
  const audio = page.locator("audio[data-portfolio-soundtrack]");
  const check = async (on) => {
    await expect(button).toHaveText(on ? "Sound on" : "Sound off");
    await expect(button).toHaveAttribute("aria-pressed", String(on));
    await expect(audio).toHaveJSProperty("paused", !on);
  };
  const mediaKey = (key) => page.evaluate((key) => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key, cancelable: true }));
  }, key);

  await mediaKey("MediaPlay");
  await check(false);
  await button.click();
  await check(true);
  await expect.poll(() => audio.evaluate((el) => el.currentTime)).toBeGreaterThan(0.3);
  await mediaKey("MediaStop");
  await check(false);
  const stopped = await audio.evaluate((el) => el.currentTime);
  await mediaKey("MediaPlayPause");
  await check(true);
  expect(await audio.evaluate((el) => el.currentTime)).toBeGreaterThanOrEqual(stopped);
  await page.keyboard.press("m");
  await check(false);
  await page.keyboard.press("m");
  await check(true);
  await page.evaluate(() => {
    const input = document.body.appendChild(document.createElement("input"));
    input.focus();
  });
  await page.keyboard.press("m");
  await check(true);
  await audio.evaluate((el) => el.pause());
  await check(false);
  if (await page.evaluate(() => !!navigator.mediaSession)) {
    await page.evaluate(() => window.actions.play());
    await check(true);
    await page.evaluate(() => window.actions.pause());
    await check(false);
  }
});

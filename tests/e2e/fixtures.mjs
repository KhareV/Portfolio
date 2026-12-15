// Section tests start on the portfolio. Chamber tests exercise the full entry.
import { test as base, expect } from "@playwright/test";

export const INTRO_SKIP_KEY = "portfolio:skip-intro";

export const skipIntro = (context) =>
  context.addInitScript((key) => {
    try {
      window.sessionStorage.setItem(key, "1");
    } catch {
      /* storage unavailable: the intro will show */
    }
  }, INTRO_SKIP_KEY);

export const test = base.extend({
  context: async ({ context }, provide) => {
    await skipIntro(context);
    await provide(context);
  },
});

export { expect };

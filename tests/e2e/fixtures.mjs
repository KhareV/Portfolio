// Shared Playwright entry point for the section specs. The winter intro is a
// scroll-driven walk that holds the home page until the visitor reaches it;
// these specs exercise the page itself, so each test's context starts as if
// the visitor had pressed "Skip intro" earlier in the session (the same
// session flag the real button sets). The intro has its own spec,
// winter-intro.spec.mjs, which imports @playwright/test directly.
import { test as base, expect } from "@playwright/test";

export const INTRO_SKIP_KEY = "winter-intro:skipped";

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

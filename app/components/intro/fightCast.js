import { castAge } from "./casting.js";
import { characterFrames as paintedFrames, stepDistance } from "./actors.js";

// The Basilisk fight drives the deployed painted cast (actors.js). This
// adds the duel's jump timing and its exposure-indexed casts.
export { stepDistance };
export const figureScale = 1;
export const airHalfTime = 0.21, leapHalfTime = 0.36;
export function jumpHeight(secondsFromApex) {
  return 11 * Math.max(0, 1 - (secondsFromApex / airHalfTime) ** 2);
}

const smooth = (x) => x * x * (3 - 2 * x);
const S = (x, a, b) => smooth(Math.max(0, Math.min(1, (x - a) / (b - a))));

export function characterFrames(make) {
  const painted = paintedFrames(make);
  return (kind, view, mode, frame, speaking = false, poisoned = false) => {
    // "castAt" and "flickAt" are casting exposures from casting.js. Map each
    // to the painted cast's eight cels: wind up, hold through the release,
    // recover. A nearby target gets a short flick with the arm half out.
    if (mode === "castAt" || mode === "flickAt") {
      const age = castAge(frame), reach = mode === "flickAt" ? 3 : 7;
      return painted(kind, view, "cast", Math.round(reach * S(age, -0.245, -0.01) * S(age, 0.395, 0.14)), Boolean(speaking), poisoned);
    }
    return painted(kind, view, mode, frame, Boolean(speaking), poisoned);
  };
}

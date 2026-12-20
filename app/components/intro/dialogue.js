// Stretch only the two conversations where the actors are standing still.
// Route, combat and camera keys stay in scene seconds. Text uses playback seconds.
const holds = [
  // Scene start, scene end, extra reading time
  [55.8, 61.4, 40],
  [123.6, 126.2, 10],
];

export function playbackTime(scene) {
  let time = scene;
  for (const [start, end, extra] of holds) {
    time += extra * Math.min(1, Math.max(0, (scene - start) / (end - start)));
  }
  return time;
}

export function sceneTime(time) {
  for (const [start, end, extra] of holds) {
    if (time <= start) break;
    if (time < end + extra) return start + (time - start) * (end - start) / (end - start + extra);
    time -= extra;
  }
  return time;
}

// A page stays on screen while the portrait moves through its delivery cues.
// Cue times are absolute so a seek can land in the middle of a paragraph.
function page(start, end, speaker, rows, first, ...rest) {
  return { start, end, speaker, rows, cues: [[start, first], ...rest] };
}

export const dialogue = [
  page(33.4, 36.9, 3, [
    "Harry! I’m trapped!",
    "Go on without me. I’ll",
    "shift these rocks!",
  ], "blocked"),
  page(37.6, 40.45, 0, [
    "Speaks Parseltongue",
    "Open... Open!",
  ], "gate"),
  page(46.8, 49.7, 0, [
    "Ginny! Ginny! Please",
    "don’t be dead!",
  ], "rescue"),
  page(50.45, 54.3, 1, [
    "She’s still alive, Harry.",
    "But only just.",
  ], "introduction"),
  page(55, 58.4, 0, [
    "Tom... Tom Riddle?",
    "What have you done to her?",
  ], "challenge"),
  page(58.65, 62.25, 1, [
    "Do you remember the first",
    "time you wrote in my diary?",
  ], "bargain"),
  page(62.45, 65.5, 0, [
    "The ink vanished. Then",
    "you wrote back.",
  ], "remember"),
  page(65.7, 77.6, 1, [
    "So I did. Every secret",
    "Ginny told me made me",
    "stronger. Soon I could make",
    "her open the Chamber and",
    "forget she’d ever done it.",
  ], "listen", [69.75, "fear"], [73.65, "chamber"]),
  page(77.8, 81.15, 0, [
    "You opened it last time,",
    "too! But why bring Ginny",
    "down here?",
  ], "why"),
  page(81.35, 88.85, 1, [
    "Because I knew you’d come.",
    "There’s one thing I’ve been",
    "dying to ask you, Harry.",
    "How did a baby survive",
    "Lord Voldemort’s curse?",
  ], "lure", [85.25, "curse"]),
  page(89.05, 92.05, 0, [
    "Why do you care? You were",
    "at school fifty years ago!",
  ], "realise"),
  page(92.25, 95.55, 1, [
    "TOM MARVOLO RIDDLE",
    "I AM LORD VOLDEMORT",
  ], "name"),
  page(95.75, 102.3, 0, [
    "You... You’re the one who",
    "killed my parents. My mum",
    "died to save me. That’s",
    "what stopped you.",
  ], "parents", [99.5, "mother"]),
  page(102.6, 105.8, 1, [
    "And who’ll save you now?",
    "Speak to me, Slytherin!",
  ], "command"),
  page(154.7, 157.2, 1, [
    "No! I won’t go back!",
    "Not into the diary!",
  ], "panic"),
  page(160.7, 166.85, 2, [
    "Harry... it was me! I opened",
    "the Chamber! I tried to get",
    "rid of the diary, I did...",
    "Then I saw you had it.",
  ], "confession", [163.55, "diary"]),
  page(167.05, 170.05, 0, [
    "So it was you who took it",
    "from my trunk!",
  ], "understand"),
  page(170.25, 173.25, 2, [
    "I was afraid he’d tell you",
    "everything. Where is he?",
  ], "where"),
  page(173.6, 176.65, 0, [
    "Riddle’s gone, Ginny.",
    "Come on. Let’s find Ron.",
  ], "comfort"),
  page(178.12, 180.82, 3, [
    "Ginny! Blimey...",
    "You’re alive!",
  ], "reunion"),
];

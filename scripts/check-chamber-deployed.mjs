// Render the deployed intro (b30df07) and the working tree side by side at
// every 30 Hz frame. Outside the Basilisk fight (68–117.7 s) the two must be
// pixel-identical; the fight itself is the only intended change.
//   node scripts/check-chamber-deployed.mjs <output dir for sample frames>
import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
async function mod(rev, name) {
  let src = rev ? execFileSync("git", ["show", rev + ":app/components/intro/" + name + ".js"], { encoding: "utf8" })
                : await readFile("app/components/intro/" + name + ".js", "utf8");
  for (const [, spec, dep] of src.matchAll(/from "(\.\/(\w+)\.js)"/g)) src = src.replace(spec, await mod(rev, dep));
  return "data:text/javascript;base64," + Buffer.from(src).toString("base64");
}
const art = {};
for (const k of ["friends", "jaw", "2", "6", "7", "8", "sanctum", "passage"])
  art[k] = "data:image/webp;base64," + execFileSync("git", ["show", "b30df07:public/chamber/" + k + ".webp"]).toString("base64");
const player = await readFile("app/components/intro/player.js", "utf8");
const helpers = player.match(/  const \{ PI,[\s\S]*?(?=\n  const rig = )/)[0];
const srcs = [await mod("b30df07", "story"), await mod(null, "story")];
const b = await chromium.launch({ headless: true });
const p = await b.newPage();
p.on("pageerror", (e) => console.error("pageerror", e.message));
await p.setContent("<canvas width=240 height=160></canvas><canvas width=240 height=160></canvas>");
const out = await p.evaluate(async ({ helpers, art, srcs, shots }) => {
  const m = Function(helpers + "\nreturn {clamp,S,u,mix,R,smooth,make}")();
  const A0 = {}, A1 = {};
  await Promise.all(Object.entries(art).map(async ([k, s]) => { for (const A of [A0, A1]) { const im = new Image(); im.src = s; await im.decode(); A[k] = im; } }));
  const cv = [...document.querySelectorAll("canvas")];
  const st = await Promise.all(srcs.map(async (s, i) => (await import(s)).createStory(cv[i].getContext("2d", { alpha: false, willReadFrequently: true }), i ? A1 : A0, m.make, m)));
  const hash = (c) => { let h = 2166136261; for (const v of new Uint32Array(c.getContext("2d").getImageData(0, 0, 240, 160).data.buffer)) h = Math.imul(h ^ v, 16777619); return h; };
  const bad = [], same = [];
  for (let f = 0; f <= 3300; f++) {
    const t = 20 + f / 30;
    st[0].render(t); st[1].render(t);
    const eq = hash(cv[0]) === hash(cv[1]);
    if (t < 68 || t > 117.7) { if (!eq) bad.push(+t.toFixed(3)); } else if (eq) same.push(+t.toFixed(3));
  }
  const imgs = {};
  for (const t of shots) { st[0].render(t); st[1].render(t); imgs[t] = cv.map((c) => c.toDataURL().split(",")[1]); }
  return { bad, sameInFight: same.length, imgs };
}, { helpers, art, srcs, shots: [25.5, 30.85, 51, 70.5, 73.5, 78.6, 88, 100.1, 108.58, 115.3, 124.65] });
await b.close();
console.log("outside the fight, frames that differ:", out.bad.length, out.bad.slice(0, 20));
if (out.bad.length) process.exitCode = 1;
console.log("inside the fight, frames identical to deployed:", out.sameInFight);
for (const [t, [a, c]] of Object.entries(out.imgs)) { await writeFile(process.argv[2] + "/dep-" + t + ".png", Buffer.from(a, "base64")); await writeFile(process.argv[2] + "/new-" + t + ".png", Buffer.from(c, "base64")); }

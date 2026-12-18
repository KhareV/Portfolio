// Record the Chamber's final mix while the story plays, as a 16-bit WAV.
//   node scripts/measure-chamber-mix.mjs http://localhost:3600 out.wav
//   ffmpeg -nostats -i out.wav -af ebur128=peak=true -f null -
// Taps the node that feeds the audio device, so it hears exactly what the
// speakers would: walk and dialogue (t 20–62), then the fight (t 70–100).
import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";

const [url, out] = process.argv.slice(2);
if (!url || !out) throw new Error("Usage: measure-chamber-mix.mjs <url> <out.wav>");

function tap() {
  const connect = AudioNode.prototype.connect;
  window.recording = { on: false, left: [], right: [], rate: 0, marks: [] };
  AudioNode.prototype.connect = function (target, ...rest) {
    const result = connect.call(this, target, ...rest);
    if (target instanceof AudioDestinationNode && !this.context.tapped) {
      const ctx = this.context;
      ctx.tapped = true;
      window.recording.rate = ctx.sampleRate;
      const probe = ctx.createScriptProcessor(4096, 2, 2);
      probe.onaudioprocess = (e) => {
        if (!window.recording.on) return;
        window.recording.left.push(new Float32Array(e.inputBuffer.getChannelData(0)));
        window.recording.right.push(new Float32Array(e.inputBuffer.getChannelData(1)));
      };
      connect.call(this, probe);
      // A ScriptProcessor only runs while connected to the destination.
      const mute = ctx.createGain();
      mute.gain.value = 0;
      connect.call(probe, mute);
      connect.call(mute, target);
    }
    return result;
  };
}

const browser = await chromium.launch({
  headless: true,
  args: ["--autoplay-policy=no-user-gesture-required", "--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await context.route("https://api.github.com/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
const page = await context.newPage();
page.on("pageerror", (e) => console.error("pageerror:", e.message));
await page.addInitScript(tap);
await page.goto(url);
await page.waitForSelector('.chamber[data-phase="ready"]', { timeout: 60000 });
await page.mouse.move(420, 310);
for (let i = 0; i < 10 && (await page.locator("#chamber-start").isHidden()); i++) {
  await page.mouse.wheel(0, 22 * 80);
  await page.waitForTimeout(2500);
}
await page.click("#chamber-start");
await page.evaluate(() => (window.recording.on = true));
await page.waitForTimeout(42000);
await page.evaluate(() => (window.recording.on = false));
// Jump into the fight: scrub to 70 s and resume.
for (let i = 0; i < 2; i++) await page.keyboard.press("ArrowRight");
await page.waitForTimeout(1500);
await page.keyboard.press("Space");
await page.waitForTimeout(500);
await page.evaluate(() => (window.recording.on = true));
await page.waitForTimeout(30000);
const { rate, pcm } = await page.evaluate(() => {
  const r = window.recording;
  r.on = false;
  const n = r.left.reduce((s, a) => s + a.length, 0);
  const pcm = new Int16Array(n * 2);
  let k = 0;
  r.left.forEach((l, j) => {
    const rr = r.right[j];
    for (let i = 0; i < l.length; i++) {
      pcm[k++] = Math.max(-32768, Math.min(32767, Math.round(l[i] * 32767)));
      pcm[k++] = Math.max(-32768, Math.min(32767, Math.round(rr[i] * 32767)));
    }
  });
  let s = "";
  const bytes = new Uint8Array(pcm.buffer);
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { rate: r.rate, pcm: btoa(s) };
});
await browser.close();
const data = Buffer.from(pcm, "base64");
const header = Buffer.alloc(44);
header.write("RIFF", 0);
header.writeUInt32LE(36 + data.length, 4);
header.write("WAVEfmt ", 8);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(2, 22);
header.writeUInt32LE(rate, 24);
header.writeUInt32LE(rate * 4, 28);
header.writeUInt16LE(4, 32);
header.writeUInt16LE(16, 34);
header.write("data", 36);
header.writeUInt32LE(data.length, 40);
await writeFile(out, Buffer.concat([header, data]));
console.log(JSON.stringify({ out, rate, seconds: data.length / 4 / rate }));

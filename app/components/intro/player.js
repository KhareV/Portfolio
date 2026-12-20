import { images, meshes, sound } from "./assets";
import { release, impact, drop, pickup } from "./pathSnakes";
import { wandSound } from "./wand";
import { createStory, pullbackTime, endTime } from "./story";

const playbackEnd = pullbackTime + 25;

export async function mountChamber(root, page, signal, onReveal, onComplete) {
  const nodes = new Map(Array.from(root.querySelectorAll("[id]"), (node) => [node.id, node]));
  const $ = (id) => nodes.get(id);
  const game = $("game"),
    ctx = game.getContext("2d", { alpha: false }),
    hudAvatar = $("chamber-avatar"),
    face = $("chamber-face");
  const { PI, cos, sin, abs, round, min, max } = Math;
  const clamp = (x, a = 0, b = 1) => max(a, min(b, x)),
    u = (x, a, b) => clamp((x - a) / (b - a)),
    smooth = (x) => x * x * (3 - 2 * x),
    S = (x, a, b) => smooth(u(x, a, b)),
    mix = (a, b, t) => a + (b - a) * t,
    make = (w, h) => {
      let a = document.createElement("canvas");
      a.width = w;
      a.height = h;
      return a;
    },
    R = (x, y = 0) => {
      let k = Math.imul(x, 1720413743) ^ Math.imul(y, 1597334677);
      k = Math.imul(k ^ (k >>> 16), 0x45d9f3b);
      return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
    };

  const rig = $("case"),
    lcd = $("lcd"),
    title = $("chamber-art"),
    startButton = $("chamber-start"),
    gc = rig.getContext("2d", { alpha: false }),
    voices = new Set();
  const pane = $("device");
  const gl =
    typeof DecompressionStream === "function" &&
    pane.getContext("webgl", {
      antialias: true,
      alpha: true,
      premultipliedAlpha: true,
      depth: true,
    });
  let ready = false,
    playing = false,
    position = 0,
    goal = 0,
    last = 0,
    playFrom = 0,
    start = 0;
  let hw,
    entered = false;
  const A = {};
  const fallback = async () => {
    Object.assign(
      A,
      await images(
        ["panel.webp", "pad.webp", "pack.webp", "reverse.webp", "cartLabel.jpg"],
        signal,
      ),
    );
    hw = null;
    pane.style.display = "none";
  };
  // Sample the supplied label once. The GL texture uses a flipped V axis.
  function drawWordmark(texture, flipped) {
    const logo = $("wordmark");
    const [x, y, w, h] = flipped ? [374, 112, 590, 57] : [294, 658, 430, 40];
    logo.width = w;
    logo.height = h;
    // This small crop is immediately read back. Keep it off the GPU queue
    // so it never has to wait for the console's large texture uploads.
    const context = logo.getContext("2d", { willReadFrequently: true });
    if (flipped) context.setTransform(1, 0, 0, -1, 0, h);
    context.drawImage(texture, x, y, w, h, 0, 0, w, h);
    const pixels = context.getImageData(0, 0, w, h);
    const rgba = pixels.data;
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[i + 3] = 255 * clamp((rgba[i] - (flipped ? 12 : 56)) / (flipped ? 220 : 124));
      rgba[i] = 225;
      rgba[i + 1] = 226;
      rgba[i + 2] = 231;
    }
    context.putImageData(pixels, 0, 0);
  }
  async function hardware() {
    if (gl) {
      try {
        const program = linkDevice();
        const [parts, maps] = await Promise.all([
          meshes(signal),
          images(["mat00.jpg", "mat01.jpg", "mat02.jpg", "mat04.jpg", "mat10.jpg"], signal, {
            bitmap: true,
          }),
        ]);
        try {
          signal.throwIfAborted();
          if (gl.isContextLost()) throw new Error("WebGL unavailable");
          drawWordmark(maps.mat02, true);
          await startDevice(program, parts, maps);
        } finally {
          for (const map of Object.values(maps)) map.close?.();
        }
        return;
      } catch {
        signal.throwIfAborted();
      }
    }
    await fallback();
    drawWordmark(A.panel, false);
  }
  signal.addEventListener(
    "abort",
    () => {
      ready = false;
      cancelAnimationFrame(raf);
      if (Ctx) {
        // A skip can happen at full level. Let the last notes decay even
        // after React removes the console, then release the audio device.
        const tail = Ctx.state === "running" && !silent && !document.hidden ? 1600 : 0;
        master.gain.setTargetAtTime(0, Ctx.currentTime, 0.24);
        setTimeout(() => Ctx.close().catch(() => {}), tail);
      }
      if (gl) gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
    { once: true },
  );
  let Ctx,
    master,
    pathMusic,
    fightMusic,
    wand,
    recorded = {},
    fxBank,
    audioUnavailable = false,
    started = false,
    silent = false,
    prev = -1,
    decodeTask;
  const volume = 0.58;
  const regions = {
      step: [0.2, 1.3899583333333334],
      click: [1.6649583333333333, 1.3899583333333334],
      turn: [3.1299166666666665, 2.149958333333333],
      slide: [5.354875, 2.149958333333333],
      slot: [7.579833333333333, 2.149958333333333],
      chime: [9.804791666666667, 2.149958333333333],
      charge: [16.479666666666667, 2.149958333333333],
      hit: [18.704625, 2.149958333333333],
      splash: [20.929583333333333, 2.149958333333333],
      poison: [23.154541666666667, 2.149958333333333],
      rustle: [25.3795, 2.149958333333333],
      hiss: [27.604458333333334, 2.149958333333333],
      bite: [29.829416666666667, 2.149958333333333],
      voice: [32.054375, 2.149958333333333],
      drop: [34.279333333333334, 2.149958333333333],
      roar: [36.50429166666667, 3.4999583333333333],
      seal: [40.07925, 3.4999583333333333],
      rock: [43.65420833333334, 3.4999583333333333],
      clear: [47.229166666666664, 4.349958333333333],
    },
    recent = new Map();
  let softBank;
  function makeSoftBank(context, bytes) {
    const view = new DataView(bytes.buffer),
      buf = context.createBuffer(1, bytes.length / 2, 24000);
    const samples = buf.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(2 * i, true) / 32768;
    return buf;
  }
  function musicTrack(buffer, level) {
    if (!buffer) return null;
    const source = Ctx.createBufferSource();
    const gain = Ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.loopEnd = buffer.duration;
    gain.gain.value = 0;
    source.connect(gain);
    gain.connect(master);
    let started = false;
    return (weight) => {
      if (!started && weight > 0) {
        // Both recordings have about 160ms of silence at the head.
        source.start(Ctx.currentTime, 0.15);
        started = true;
      }
      gain.gain.setTargetAtTime(level * weight, Ctx.currentTime, 0.075);
    };
  }

  let lastBlend = -1;
  let lastLevel;
  function masterLevel(t) {
    // Follow the final LCD zoom in both directions. Smooth over wheel jumps.
    const level = silent || document.hidden ? 0 : volume * (1 - S(t, playbackEnd - 11, playbackEnd));
    if (level === lastLevel) return;
    lastLevel = level;
    master.gain.setTargetAtTime(level, Ctx.currentTime, silent || document.hidden ? 0.035 : 0.16);
  }
  function mixScore(t) {
    if (!started) return;
    masterLevel(t);
    if (!pathMusic && !fightMusic) return;
    // Center an equal-power crossfade on the black frame in the doorway.
    // Keep the sources running so reversing direction never restarts a loop.
    const blend = !fightMusic ? 0 : !pathMusic ? 1 : S(t, 41.62, 44.02);
    if (blend === lastBlend) return;
    lastBlend = blend;
    pathMusic?.(cos(blend * PI / 2));
    fightMusic?.(sin(blend * PI / 2));
  }
  function mixLevels() {
    if (!Ctx) return;
    mixScore(position);
  }
  function prepareMix() {
    if (silent || document.hidden || signal.aborted) return;
    try {
      if (!Ctx) {
        Ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = Ctx.createGain();
        wand = wandSound(Ctx);
        master.connect(Ctx.destination);
        master.gain.value = volume;
      }
      if (started && Ctx.state !== "running") Ctx.resume().catch(() => {});
      if (!decodeTask) {
        // Start the opening loop independently of the battle score and effects.
        const opening = sound(Ctx, signal, "chamber-of-secrets.mp3", "high").then((buffer) => {
          if (signal.aborted) return;
          pathMusic = musicTrack(buffer, 0.62);
          mixScore(position);
        });
        decodeTask = Promise.all([
          opening,
          ...["gringott-dungeon.mp3", "effects.mp3", "steps.pcm",
            "wand-charge.wav", "wand-release.wav", "dialogue.wav"].map((name) => sound(Ctx, signal, name)),
        ])
          .then(([, fight, effects, steps, charge, cast, voice]) => {
            if (signal.aborted) return;
            fxBank = effects;
            recorded = { charge, cast, ice: cast, voice };
            if (steps) softBank = makeSoftBank(Ctx, steps);
            fightMusic = musicTrack(fight, 0.565);
            audioUnavailable = !pathMusic && !fight && !effects && !steps && !charge && !cast && !voice;
            mixLevels();
          })
          .catch((err) => {
            decodeTask = null;
            if (!signal.aborted) {
              console.warn("Audio decode", err.message);
            }
          });
      }
      mixLevels();
    } catch (err) {
      console.error("Audio", err.message);
    }
  }
  function effect(e, delay = 0) {
    if (!started || silent || Ctx?.state !== "running" || document.hidden) return;
    let now = Ctx.currentTime,
      stamp = recent.get(e.name);
    const shoe = e.name === "step";
    const spell = e.name === "ice" || e.name === "cast";
    const clip = recorded[e.name];
    const buffer = clip || (spell ? wand : shoe ? softBank : fxBank);
    if (!buffer) return;
    if (
      stamp !== undefined &&
      now - stamp < (shoe ? (playing ? 0.168 : 0.238) : e.priority < 2 ? 0.115 : 0.075)
    )
      return;
    if (voices.size > 13 && e.priority < 4) return;
    recent.set(e.name, now);
    const s = Ctx.createBufferSource(),
      gain = Ctx.createGain(),
      [offset, duration] = clip || spell ? [0, buffer.duration] : shoe ? [e.sample * 0.2, 0.2] : regions[e.name];
    s.buffer = buffer;
    // Fit the swell to the wind-up, including the shorter path gesture.
    if (e.name === "charge") s.playbackRate.value = (clip?.duration ?? 0.595) / e.windup;
    else s.playbackRate.value = e.name === "ice" ? e.rate * 1.1 : e.rate;
    gain.gain.value = e.v;
    s.connect(gain);
    if (e.pan && Ctx.createStereoPanner) {
      let p = Ctx.createStereoPanner();
      p.pan.value = e.pan;
      gain.connect(p);
      p.connect(master);
    } else gain.connect(master);
    s.onended = () => {
      voices.delete(s);
      s.disconnect();
      gain.disconnect();
    };
    voices.add(s);
    s.start(now + delay, offset, duration);
  }
  function score(t, from) {
    if (!Ctx || audioUnavailable) return;
    mixScore(t);
    if (silent) return;
    if (t === from || abs(t - from) > 6) return;
    let v = cues.filter((q) => (t > from ? q.t > from && q.t <= t : q.t < from && q.t >= t));
    if ((!playing && abs(t - from) > 0.42) || v.some((q) => q.priority >= 4))
      v = v.filter((q) => q.name !== "step");
    v.sort((a, b) => b.priority - a.priority || abs(a.t - t) - abs(b.t - t));
    for (let j = 0; j < min(v.length, abs(t - from) > 0.8 ? 1 : 3); j++) effect(v[j], j * 0.014);
  }
  let W,
    H,
    dpr,
    flatScale,
    fit,
    stageImage,
    screenLift,
    raf = 0;
  // The mesh, fallback and DOM overlay must share the LCD's centre during
  // both dissolves. Even a small difference doubles the lettering on exit.
  function lcdLift(open, end) {
    return 180 * fit * (1 - end) * (1 - open) + screenLift * open;
  }
  function resizeStage() {
    W = $("stage").clientWidth;
    H = $("stage").clientHeight;
    dpr = min(1.75, devicePixelRatio || 1, 2000 / W);
    rig.width = round(W * dpr);
    rig.height = round(H * dpr);
    // Preserve the entire 3:2 pixel grid. The extra space under the LCD
    // carries the same wordmark as the physical console during the zoom.
    flatScale = min((H * 0.9) / 240, (W * 0.96) / 360);
    screenLift = 240 * flatScale * 0.029;
    fit = min(W / 660, H / 1160);
    stageImage = make(rig.width, rig.height);
    {
      const c = stageImage.getContext("2d");
      const a = A.night,
        w = rig.width,
        h = rig.height;
      let r = max(w / a.width, h / a.height),
        bw = r * a.width,
        bh = r * a.height;
      c.drawImage(a, (w - bw) * (w < h ? 0.115 : 0.5), (h - bh) * 0.46, bw, bh);
    }
    gc.drawImage(stageImage, 0, 0);
  }
  const ribbonText = [..."✽  秘密の部屋  "];
  let lastRibbon = 0;
  function paintRibbons(t, w, h) {
    lastRibbon = performance.now();
    const width = min(w * 0.071, h * 0.067);
    const step = width * 0.64;
    const fade = 1 - S(t, 1.1, 5.1);
    const shift = ((t * 1.38 + lastRibbon * 0.00042) * width) % (step * ribbonText.length);
    const amplitude = min(h * 0.077, w * 0.09);
    const frequency = 6.6 / w;
    gc.font = "600 " + width * 0.49 + 'px "Noto Serif CJK JP","Yu Mincho",serif';
    gc.textBaseline = "middle";
    gc.textAlign = "center";
    for (let j = 0; j < 2; j++) {
      const phase = t * 0.33 + 3.1 * j;
      const middle = h * 0.62 + j * min(h * 0.046, w * 0.062);
      const y = (x) => middle + amplitude * sin(frequency * x + phase);
      const paper = j ? "#3441ac" : "#f4edd7";
      gc.beginPath();
      for (let x = -4; x <= w + 6; x += 3) gc.lineTo(x, y(x));
      gc.globalAlpha = (j ? 0.96 : 0.92) * fade;
      gc.strokeStyle = paper;
      gc.lineWidth = width;
      gc.stroke();
      gc.strokeStyle = j ? "#e8d6a488" : "#78644c80";
      gc.lineWidth = width * 0.88;
      gc.stroke();
      gc.strokeStyle = paper;
      gc.lineWidth = width * 0.85;
      gc.stroke();
      gc.fillStyle = j ? "#f9edcf" : "#131733";
      const offset = j ? -shift : shift;
      for (let i = Math.floor(-offset / step); i * step + offset <= w + step; i++) {
        const ch = ribbonText[(i + ribbonText.length) % ribbonText.length];
        if (ch === " ") continue;
        const x = i * step + offset;
        gc.save();
        gc.translate(x, y(x));
        gc.rotate(Math.atan(amplitude * frequency * cos(frequency * x + phase)));
        gc.fillText(ch, 0, 0);
        gc.restore();
      }
    }
  }
  function paintNight(t, open) {
    const w = rig.width,
      h = rig.height;
    gc.setTransform(1, 0, 0, 1, 0, 0);
    let b = 1 + 0.065 * sin(PI * clamp(t / 20)) + 0.1 * S(t, 130, 155);
    gc.drawImage(stageImage, (1 - b) * w * 0.5, (1 - b) * h * 0.5, w * b, h * b);
    gc.save();
    if (t < 5.1) paintRibbons(t, w, h);
    for (let i = 0; i < 39; i++) {
      let f = (R(i, 292) + t * (0.016 + 0.032 * R(i, 63))) % 1;
      let x = w * (1.18 - f * 0.65 - R(i, 37) * 0.7 + 0.06 * sin(5 * f + i)),
        y = h * f;
      let z = (0.45 + R(i, 46)) * min(w, h) * 0.006;
      gc.fillStyle = i % 3 ? "#ffbdb0" : "#ffdf99";
      gc.globalAlpha = 0.8 * (1 - open) * sin(PI * f);
      gc.beginPath();
      gc.ellipse(x, y, z, abs(0.52 * z * cos(i + t * 1.67)), i + t * 0.86, 0, PI * 2);
      gc.fill();
    }
    gc.globalAlpha = 0.77 * open;
    gc.fillStyle = "#050a15";
    gc.fillRect(0, 0, w, h);
    gc.restore();
  }

  // Positions in millimetres, sampled from both supplied SP models.
  const vs = `attribute vec3 p,n;attribute vec2 uv;
uniform vec3 center,cam,cart,spin;
uniform vec4 lens;
uniform float kind,power;
varying vec3 P,N,V;
varying vec2 tc;
mat3 rx(float a){float s=sin(a),c=cos(a);return mat3(1,0,0,0,c,s,0,-s,c);}
mat3 ry(float a){float s=sin(a),c=cos(a);return mat3(c,0,-s,0,1,0,s,0,c);}
mat3 rz(float a){float s=sin(a),c=cos(a);return mat3(c,s,0,-s,c,0,0,0,1);}
void main(){
 P=p/280.;N=n/32000.;tc=uv/24000.;
 if(kind==5.){
  mat3 rot=rz(spin.z)*ry(spin.y)*rx(spin.x);
  P=rot*((P-vec3(0.,20.798,3.04))*vec3(.996,1.,.966))+cart;
  N=rot*N;
 }
 if(kind==8.)P.z-=power*2.35;
 mat3 view=rz(cam.z)*rx(cam.y)*ry(cam.x);
 vec3 q=view*(P-center);
 float distance=lens.z-q.z;
 V=(vec3(0.,0.,lens.z)-q)*view;
 gl_Position=vec4(q.xy*lens.xy*lens.z,-q.z*.76,distance);
}`;
  const fshell = `precision highp float;
varying vec3 P,N,V; varying vec2 tc;
uniform sampler2D tex,display;
uniform float kind,power,live,shine;
void main(){
 vec3 base=texture2D(tex,tc).rgb,n=normalize(N),v=normalize(V),r=reflect(-v,n);
 vec3 l=normalize(vec3(-.6,1.,.74));
 float fres=pow(1.-clamp(dot(v,n),0.,1.),3.);
 float top=smoothstep(.35,.89,r.y),edge=pow(max(dot(n,normalize(vec3(.7,.5,-1.))),0.),4.);
 float strip=smoothstep(.83,.97,dot(r,normalize(vec3(-1.,.68,.72))));
 float band=smoothstep(.89,.99,dot(r,normalize(vec3(1.,.64,-.23))));
 vec3 shade=vec3(.32,.36,.45)+vec3(.78,.762,.72)*max(dot(n,l),0.)+vec3(.09,.12,.24)*max(n.x,0.);
 float metallic=kind==5.?.29:1.;
 vec3 col=base*shade+metallic*(vec3(.25,.34,.46)*edge+vec3(.13,.16,.2)*top+vec3(.33,.38,.44)*band+vec3(.34,.33,.31)*strip+vec3(.20,.27,.41)*fres);
 if(kind==4.||kind==0.)col*=vec3(.97,.97,1.02);
 if(kind==4.&&abs(P.x)<32.&&P.y<7.7&&P.z>7.&&P.z<40.)col*=.32;
 if(kind==5.)col=mix(col,base*vec3(1.,.97,.97)+strip*.09,.62)*(.27+.73*smoothstep(31.,42.,P.z));
 if(kind==7.)col=mix(col,vec3(.4,1.,.3),power);
 if(kind==6.){
  vec2 st=vec2(.5+P.x/62.76,.5+(61.594-P.y)/40.415);
  col=vec3(.023,.03,.044)+texture2D(tex,vec2(tc.x,tc.y-.501)).rgb;
  if(min(st.x,st.y)>=0.&&max(st.x,st.y)<=1.){
    col=mix(vec3(.048,.075,.075),texture2D(display,st).rgb,live);
  }
  float reflection=.016+.07*smoothstep(-.18,.15,r.x+r.y*.55)+.07*strip;
  col+=shine*(vec3(.8,.91,1.)*reflection+vec3(.065,.1,.19)*fres);
 }
 float fade=smoothstep(.07,.16,shine);if(kind==6.&&abs(P.x)<31.38&&abs(P.y-61.594)<20.2075)fade=1.;gl_FragColor=vec4(col*fade,fade);
}`;
  // Let both shaders compile while the mesh and images are in flight.
  function linkDevice() {
    const pr = gl.createProgram();
    for (let [type, src] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fshell],
    ]) {
      let shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      gl.attachShader(pr, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(pr);
    gl.flush();
    return pr;
  }
  async function startDevice(pr, parts, A) {
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    const uniform = (s) => gl.getUniformLocation(pr, s),
      uni = Object.fromEntries(
        [
          "tex",
          "display",
          "center",
          "cam",
          "cart",
          "spin",
          "lens",
          "kind",
          "power",
          "live",
          "shine",
        ].map((s) => [s, uniform(s)]),
      );
    gl.uniform1i(uni.tex, 0);
    gl.uniform1i(uni.display, 1);
    const atts = ["p", "n", "uv"].map((s) => gl.getAttribLocation(pr, s));
    const newTex = (im, filter) => {
      let a = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, a);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        filter ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST,
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter ? gl.LINEAR : gl.NEAREST);
      if (im) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      if (filter) gl.generateMipmap(gl.TEXTURE_2D);
      return a;
    };
    // Yield between large texture uploads so the browser can paint the
    // loading screen and process input, including Escape, on slower GPUs.
    const maps = [];
    let slice = performance.now();
    for (const image of [A.mat00, A.mat01, A.mat02, null, A.mat04, A.mat10]) {
      if (performance.now() - slice > 8) {
        await new Promise((resume) => setTimeout(resume, 0));
        signal.throwIfAborted();
        slice = performance.now();
      }
      maps.push(image && newTex(image, true));
    }
    if (gl.isContextLost()) throw new Error("WebGL unavailable");
    const items = parts.map(([m, p, inds]) => {
      const buffer = (type, b) => {
        let x = gl.createBuffer();
        gl.bindBuffer(type, x);
        gl.bufferData(type, b, gl.STATIC_DRAW);
        return x;
      };
      return [
        m,
        buffer(gl.ARRAY_BUFFER, p),
        buffer(gl.ELEMENT_ARRAY_BUFFER, inds),
        inds.length / 2,
      ];
    });
    gl.activeTexture(gl.TEXTURE1);
    const panel = newTex(null, false);
    gl.activeTexture(gl.TEXTURE0);
    let lastPanel = -1;
    for (const attribute of atts) gl.enableVertexAttribArray(attribute);
    hw = function (t, open, end) {
      if (pane.width !== rig.width || pane.height !== rig.height) {
        pane.width = rig.width;
        pane.height = rig.height;
        gl.viewport(0, 0, pane.width, pane.height);
      }
      css(pane, "display", "block");
      const glide = (a, b) => {
        let k = u(t, a, b);
        return k * k * k * (10 + k * (6 * k - 15));
      };
      const home = t > 129,
        turn = glide(3.32, 7.56),
        seat = glide(7.31, 10.21),
        straight = glide(10.1, 16.5);
      const detail = glide(0, 3.12) * (1 - glide(3.35, 6.32)),
        inspect = glide(0, 3.9),
        focus = glide(5.36, 8.05) * (1 - glide(10.26, 14.2));
      const power = S(t, 11.24, 11.59),
        live = S(t, 11.56, 12.1);
      const dock = 26.58 + 0.48 * sin(PI * S(t, 10.15, 10.44));
      const z = mix(97 + 6 * inspect - 36 * turn, dock, seat);
      const px = (mix(5, 20, S(W / H, 0.5, 1.1)) * (1 - inspect) - 6 * inspect) * (1 - turn),
        py = mix(32 - 9 * inspect, 4.14, turn) + 9 * sin(turn * PI);
      let yaw = (0.34 - 0.69 * glide(1.15, 8.4) + 0.43 * glide(9.1, 14.9)) * (1 - straight),
        pitch = mix(0.56 - 0.34 * focus - 0.2 * detail - 0.11 * (1 - inspect), PI / 12, straight);
      let roll = (-0.127 + 0.215 * glide(0, 6) - 0.137 * seat) * (1 - straight);
      const frame = glide(13.2, 18.55);
      const targetY = mix(mix(36 - 4 * focus, py + 3, detail), 61.594, frame);
      const targetZ = mix(mix(17 + 24 * focus, z, detail), -44.77, frame);
      const cx = detail * px + (1 - inspect) * min(14, (W / H) * 9);
      let unit = mix(
        min(W / 148, H / 225) * (1.015 + 0.13 * focus + 0.09 * seat),
        min(W / 102, H / 118) * (1 + 0.17 * inspect),
        detail,
      );
      unit = min(unit, W / (149 + 14 * focus - 62 * detail));
      if (home) unit = min(W / 138, H / 201) * 1.04;
      let scale = mix(
        mix(unit, (flatScale * 360) / 62.76, open),
        max(W / 62.76, H / 41.84) * 1.04,
        end,
      );
      // Move along the tilted plane of the LCD so the mesh and the pixel
      // canvas meet at precisely the same point in both directions.
      const lift = home ? lcdLift(open, end) : screenLift * open;
      const centerY = targetY - (lift / scale) * cos(pitch);
      const centerZ = targetZ + (lift / scale) * sin(pitch);
      let dist = 360 - 50 * detail - 43 * focus;
      paintNight(t, open);

      gc.save();
      gc.translate(rig.width * 0.5, rig.height * 0.862);
      gc.scale(unit * dpr, unit * dpr * 0.14);
      let halo = gc.createRadialGradient(0, 0, 0, 0, 0, 52);
      halo.addColorStop(0, "#020412b8");
      halo.addColorStop(1, "#02041200");
      gc.fillStyle = halo;
      gc.globalAlpha = 1 - open;
      gc.fillRect(-54, -53, 108, 106);
      gc.restore();
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3f(uni.center, cx, centerY, centerZ);
      gl.uniform3f(uni.cam, yaw, pitch, roll);
      gl.uniform3f(uni.cart, px, py, z);
      gl.uniform3f(
        uni.spin,
        mix(-0.28 - 0.15 * inspect, PI / 2, turn),
        (-0.62 + 0.37 * inspect) * (1 - turn),
        (0.029 + 0.04 * inspect) * (1 - turn),
      );
      gl.uniform4f(uni.lens, (scale * 2) / W, (scale * 2) / H, dist, 0);
      gl.uniform1f(uni.power, power);
      gl.uniform1f(uni.live, live);
      gl.uniform1f(uni.shine, 1 - open);
      // Include the last few strides as the console recedes, then hold the LCD.
      if (prev !== lastPanel) {
        lastPanel = prev;
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, panel);
        // Reallocate on each switch between the 2× title and native game grid.
        const frame = prev === 20 ? title : game;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, frame === title ? gl.LINEAR : gl.NEAREST);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, frame);
        gl.activeTexture(gl.TEXTURE0);
      }
      for (let [m, vb, ib, count] of items) {
        gl.uniform1f(uni.kind, m);
        gl.bindTexture(gl.TEXTURE_2D, maps[m === 6 ? 2 : m >= 7 ? 4 : m]);
        gl.bindBuffer(gl.ARRAY_BUFFER, vb);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
        for (let j = 0; j < 3; j++) {
          gl.vertexAttribPointer(atts[j], j === 2 ? 2 : 3, gl.SHORT, false, 16, 6 * j);
        }
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      }
      return (scale * 62.76) / 360;
    };
  }

  function boxCase(x, y, w, h, r, fill) {
    gc.fillStyle = fill;
    gc.beginPath();
    gc.roundRect(x, y, w, h, r);
    gc.fill();
  }
  function paintShell(t, open, end) {
    let close = S(t, 3.4, 7.3) * S(t, 12.6, 10.5),
      zoom = S(t, 14.6, 20) * S(t, 136.9, 130);
    let k = mix(mix(fit * (1 + 0.07 * close), flatScale, zoom), max(W / 360, H / 240), end);
    const tilt = (1 - open) * (1 - S(open, 0.5, 0.84)) * (1 - S(t, 134, 137.9));
    const yaw = mix(-0.22, 0.17, S(t, 1, 13)) * tilt,
      roll = mix(-0.109, 0.036, S(t, 0.1, 8)) * tilt;
    const center = H / 2 - lcdLift(open, end) - fit * (68 * (1 - S(t, 10, 14)) + 22 * close);
    paintNight(t, open);
    gc.setTransform(dpr * k, 0, 0, dpr * k, W * dpr * 0.5, center * dpr);
    gc.rotate(roll);
    let mask = 1 - S(open, 0.84, 0.93);
    gc.globalAlpha = mask;
    if (k < fit * 1.4) {
      gc.globalAlpha = mask * S(k, fit * 1.4, fit * 1.05);
      let shade = gc.createRadialGradient(0, 0, 0, 0, 0, 353);
      shade.addColorStop(0, "#000b");
      shade.addColorStop(1, "#0000");
      gc.save();
      gc.translate(0, 480);
      gc.scale(1, 0.18);
      gc.fillStyle = shade;
      gc.fillRect(-354, -354, 708, 708);
      gc.restore();
      gc.globalAlpha = mask;
    }
    gc.save();
    gc.translate(0, 217);
    let ang = 0.55 - 0.1 * close + 0.045 * S(t, 9, 14);
    gc.transform(cos(yaw), 0, -yaw * 0.52, ang, 0, 0);
    const spin = PI * S(t, 3.1, 7.27),
      slide = S(t, 7.7, 10.15),
      rot = cos(spin),
      expose = abs(rot),
      gap = 42 * abs(sin(spin)),
      seat = 634 - 302 * slide + 1.6 * sin(PI * S(t, 10.1, 10.6));
    gc.save();
    gc.translate(-79 * S(t, 6.45, 0), seat);
    gc.rotate(0.14 * S(t, 6.7, 0.2));
    let length = 226 * expose,
      thick = 36 + gap * 0.35;
    boxCase(-186, -length / 2, 372, length + thick, 8, "#15171b");
    if (length > 1) gc.drawImage(rot >= 0 ? A.pack : A.reverse, -187, -length / 2, 374, length);
    if (rot > 0 && length > 1) gc.drawImage(A.cartLabel, -158, -length * 0.31, 316, length * 0.73);
    let y = length / 2,
      g = gc.createLinearGradient(0, y, 0, y + thick);
    g.addColorStop(0, "#767985");
    g.addColorStop(0.2, "#494d59");
    g.addColorStop(0.72, "#353944");
    g.addColorStop(1, "#1a1c22");
    boxCase(-189, y, 378, thick, 6, g);
    boxCase(-177, y + 6, 354, 2, 1, "#262832");
    gc.restore();
    // The opaque upper deck occludes the inserted portion. Draw the exposed
    // back of the cartridge within and below the actual slot mouth.
    gc.drawImage(A.pad, -250, 0, 500, 460);
    if (t >= 7.3) {
      let bottom = seat + 113,
        top = max(401, seat - 113);
      if (top < bottom) {
        gc.drawImage(
          A.reverse,
          0,
          2 * (top - seat + 113),
          748,
          2 * (bottom - top),
          -187,
          top,
          374,
          bottom - top,
        );
      }
      boxCase(-189, bottom - 1, 378, 35, 5, "#272b34");
      boxCase(-186, bottom, 372, 5, 2, "#646879");
      boxCase(-179, bottom + 22, 358, 3, 1, "#191b20");
    }
    if (t > 11.6) boxCase(227, 42, 8, 24, 3, "#a7fa65");
    gc.restore();
    gc.scale(cos(yaw), 1);
    for (let n = 3; n > 0; n--)
      boxCase(
        -245 - yaw * n * 12,
        -190 - n,
        490,
        411,
        34,
        ["", "#999fa9", "#585e6a", "#454852"][n],
      );
    gc.drawImage(A.panel, -250, -192, 500, 446);
    gc.globalAlpha = 1;
    if (t <= 138) {
      boxCase(-180, -120, 360, 240, 1, "#15191d");
      gc.globalAlpha = S(t, 11.56, 12.1);
      gc.imageSmoothingEnabled = t < 20;
      gc.drawImage(t < 20 ? title : game, -180, -120, 360, 240);
      gc.imageSmoothingEnabled = true;
    }
    if (t < 138) {
      let g = gc.createLinearGradient(-200 + 120 * yaw, -90, 70, 142);
      g.addColorStop(0, "#d7edff20");
      g.addColorStop(0.47, "#bed9ed09");
      g.addColorStop(0.48, "#ffffff00");
      gc.globalAlpha = mask;
      boxCase(-180, -120, 360, 240, 0, g);
    }
    gc.globalAlpha = 1;
    gc.setTransform(1, 0, 0, 1, 0, 0);
    return k;
  }
  function css(o, p, v) {
    if (o.style[p] !== v) o.style[p] = v;
  }

  function show(t, dt = 0) {
    if (!ready || root.inert) return;
    if (started) {
      // Items can still be in flight while Harry is moving to the next bend.
      if (dt && position < 42.82 && t > 20) {
        for (const snake of passage.snakes) {
          const age = snake.age;
          if (age === null || age >= pickup) continue;
          const crosses = (at) => age < at && age + dt >= at;
          if (crosses(release)) effect({ name: "cast", rate: 1.12, v: 0.32, priority: 3 });
          if (crosses(impact)) effect({ name: "hit", rate: 1.5, v: 0.19, priority: 3 });
          if (crosses(drop)) effect({ name: "drop", rate: 1.55, v: 0.12, priority: 2 });
          if (crosses(pickup)) {
            effect({ name: "chime", rate: 1.65, v: 0.19, priority: 2 });
            if (!passage.active || passage.active === snake)
              game.setAttribute("aria-label", `Collected the ${snake.item}.`);
          }
        }
      }
      t = passage.advance(t, dt);
      if (passage.active) goal = t;
    }
    if (t >= playbackEnd) {
      ready = false;
      onComplete();
      return;
    }
    if (!started && t >= 20) {
      playing = false;
      goal = t = 20;
    }
    const atTitle = !started && t === 20;
    const wasAtTitle = !startButton.hidden;
    if (atTitle !== wasAtTitle) {
      startButton.hidden = !atTitle;
      game.setAttribute(
        "aria-label",
        atTitle ? "Chamber of Secrets title screen" : "Harry Potter and the Basilisk",
      );
      if (atTitle) startButton.focus({ preventScroll: true });
    }
    if ((position === 0) !== (t === 0)) root.toggleAttribute("data-advanced", t > 0);
    score(t, position);
    position = t;
    const inside = t >= 20 && t <= pullbackTime;
    const gt = clamp(t, 20, endTime);
    if (prev !== gt || patrolInView()) {
      if (prev < 36 && gt >= 36) game.setAttribute("aria-label", "Harry Potter and the Basilisk");
      const remaining = passage.active?.age === null ? passage.snakes.length - passage.active.index : 0;
      if (remaining !== waiting) {
        waiting = remaining;
        game.setAttribute("aria-label", waiting
          ? `Press X or click to cast. ${waiting} ${waiting === 1 ? "snake" : "snakes"} left before the gate.`
          : "Harry Potter and the Basilisk");
      }
      const speaking = gt > 20 && render(gt);
      css(hudAvatar, "opacity", String(gt > 20 ? avatar.opacity : 0));
      css(hudAvatar, "filter", avatar.sickness ? `hue-rotate(${avatar.sickness * 60}deg)` : "none");
      if (face.hidden === speaking) face.hidden = !speaking;
      if (prev < 20.72 || gt < 20.72) {
        title.hidden = gt >= 20.72;
        css(title, "opacity", String(1 - S(gt, 20, 20.72)));
      }
      prev = gt;
    }
    // During the story only the game canvas changes. Keep the
    // surround static and leave WebGL idle until the camera pulls back.
    if (inside && inStory) return;
    inStory = inside;
    // The console animation has its own 25-second outro keyed from 130.
    if (t > 130) t = 130 + max(0, t - pullbackTime);
    const enter = t > 138;
    const open = S(t, 14.6, 20) * S(t, 136.9, 130);
    const end = S(t, 146.6, 155);
    // Match the shell fade in both renderers. Only the LCD wordmark
    // remains when it starts to shrink at 0.93.
    const bezel = S(open, 0.84, 0.93);
    if (inside) {
      pane.style.display = "none";
      // The game can stay on the LCD for minutes. Release the full-size
      // depth and multisample buffers until hw() draws the console again.
      if (hw && pane.width !== 1) pane.width = pane.height = 1;
      // Repaint the dimmed artwork once on entry and after each resize.
      paintNight(20, 1);
    }
    const scale = inside ? flatScale : hw ? hw(t, open, end) : paintShell(t, open, end);
    css(lcd, "display", bezel > 0 || enter ? "block" : "none");
    if (bezel > 0 || enter) {
      const w = 360 * scale,
        h = 240 * scale;
      const cy = H / 2 - (hw && t < 20 ? screenLift * open : lcdLift(open, end));
      lcd.toggleAttribute("data-bezel", !enter);
      if (!enter) {
        // Register the label with the mesh during the dissolve, then fit
        // it into the bottom border as the LCD reaches full height.
        const settle = S(open, 0.93, 1);
        const logo = $("wordmark");
        css(logo, "width", w * mix(hw ? 0.556 : 0.597, 0.39, settle) + "px");
        css(logo, "left", w * mix(hw ? 0.514 : 0.5125, 0.5, settle) + "px");
        css(logo, "top", h * mix(hw ? 1.078 : 1.1125, 1.043, settle) + "px");
      }
      css(lcd, "opacity", enter ? "1" : String(bezel));
      css(lcd, "width", w + "px");
      css(lcd, "height", h + "px");
      css(lcd, "left", (W - w) / 2 + "px");
      css(lcd, "top", cy - h / 2 + "px");
      css(lcd, "backgroundColor", enter ? "#080d18" : "transparent");
    }
    // The actual React home page stays in its original DOM position. Project
    // it into the LCD, then return it to normal flow at full viewport scale.
    if (enter) {
      if (!entered) {
        entered = true;
        onReveal();
      }
      const ratio = min(1, min(360 / W, 240 / H) * scale);
      page.style.setProperty(
        "--chamber-view",
        "translateY(" + -180 * fit * (1 - end) + "px) scale(" + ratio + ")",
      );
      // The page and the LCD have different aspect ratios. Fade the entire
      // display through its dark glass so no slice of either layer remains.
      page.style.setProperty("--chamber-opacity", String(S(t, 140, 143.75)));
      css(game, "opacity", String(1 - S(t, 138, 141.75)));
      if (!page.hasAttribute("data-lcd")) page.dataset.lcd = "";
    } else if (page.hasAttribute("data-lcd")) {
      delete page.dataset.lcd;
      css(game, "opacity", "1");
    }
  }
  let inStory = false, waiting = 0, paused = false;
  function hush() {
    for (let o of voices)
      try {
        o.stop();
      } catch {}
    voices.clear();
  }
  function patrolInView() {
    return position > 21 && position < 36;
  }
  function jump(t) {
    playing = false;
    if (abs(t - position) > 6) hush();
    goal = clamp(t, 0, playbackEnd);
    show(goal);
    if (goal < 5.1) wake();
  }
  function play(t = position) {
    if (!ready) return;
    if (t >= playbackEnd) t = 0;
    hush();
    goal = t;
    show(t);
    playing = true;
    paused = false;
    playFrom = position;
    last = start = performance.now();
    wake();
  }
  function pause() {
    playing = false;
    goal = position;
  }
  function wake() {
    if (ready && !raf && !document.hidden) raf = requestAnimationFrame(tick);
  }
  function tick(now) {
    raf = 0;
    if (!ready || document.hidden || root.inert) return;
    const elapsed = max(0, now - last) * 0.001;
    if (passage.active && !paused && (playing || goal >= position)) {
      // Keep the patrol clock running without banking time at a cast prompt.
      show(position, elapsed);
      playFrom = position;
      start = now;
    } else if (playing) {
      let t = clamp(playFrom + (now - start) * 0.001, playFrom, playbackEnd);
      show(t, elapsed);
      goal = position;
      if (!ready) return;
    } else if (!paused && abs(goal - position) > 0.00001) {
      const settling = !started && goal === 20;
      // The rate limit below also bounds each camera move on slower GPUs.
      const dt = clamp(now - last, 4, settling ? 120 : 34);
      const next = mix(position, goal, 1 - Math.exp(-dt / (position < 20 ? 158 : 110)));
      // Let the cartridge seat before the camera moves in, even on a
      // single large trackpad flick. Ease out into the stationary title.
      const limit = position + dt * (position < 11.5 ? 0.024 : 0.009);
      if (abs(goal - position) < (settling ? 0.06 : 0.009)) show(goal, elapsed);
      else if (started && position < 37 && goal > 20)
        show(min(next, max(20, position) + dt * 0.0048), elapsed);
      else show(settling ? min(next, limit) : next, elapsed);
    } else if (!paused && patrolInView()) {
      // Resting between scroll gestures leaves the patrols running.
      show(position, elapsed);
    } else if (position < 5.1 && now - lastRibbon >= 30) {
      // While waiting for input, redraw only the ribbon band. The console
      // stays on its own WebGL surface and the audio timeline stays still.
      if (hw) {
        gc.save();
        gc.beginPath();
        gc.rect(0, rig.height * 0.49, rig.width, rig.height * 0.31);
        gc.clip();
        paintNight(position, 0);
        gc.restore();
      } else paintShell(position, 0, 0);
    }
    last = now;
    if (playing || position < 5.1 || (!paused && (patrolInView() || abs(goal - position) > 0.00001))) wake();
  }

  // The intro owns input only while it is on screen. Keep document scroll at
  // zero so the page and all its scroll-driven sections start in sync.
  function listen(target, type, handler, options) {
    target.addEventListener(type, handler, { signal, ...options });
  }
  function scrub(delta, step = false) {
    if (!delta || root.inert) return;
    const holding = ready && passage.active;
    if (holding && (delta > 0 || holding.age !== null)) return;
    if (playing) pause();
    paused = false;
    // Ignore tiny reverse bounces at the end of a trackpad gesture.
    if (!started && goal === 20 && delta < 0 && delta > -0.075) return;
    if (!raf) last = performance.now();
    goal = clamp(goal + delta, 0, started ? playbackEnd : 20);
    // Keep a single large wheel flick from skipping the gate dialogue.
    if (!step && position >= 20 && position < 36 && delta > 0) goal = min(goal, 37);
    // Once the power comes on, finish the push into the LCD. Consume any
    // leftover wheel momentum at the title instead of skipping into the game.
    if (!started && delta > 0 && goal >= 12) goal = 20;
    wake();
  }
  function pressStart() {
    if (!ready || started || startButton.hidden || root.inert) return;
    started = true;
    prepareMix();
    play();
    if (!Ctx || silent) return;
    const confirm = () => {
      if (!ready || signal.aborted) return;
      effect({ name: "click", rate: 1.12, v: 0.36, priority: 4 });
      effect({ name: "chime", rate: 1.25, v: 0.42, priority: 4 }, 0.06);
    };
    if (Ctx.state === "running" && fxBank) confirm();
    else Promise.all([Ctx.resume(), decodeTask]).then(() => {
      if (position < 21) confirm();
    }).catch(() => {});
  }
  listen(startButton, "click", pressStart);
  // Keep initial scroll intent even while the artwork is decoding.
  listen(
    root,
    "wheel",
    (event) => {
      if (event.ctrlKey) return;
      event.preventDefault();
      scrub(
        (event.deltaY *
          (event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? window.innerHeight : 1)) /
          80,
      );
    },
    { passive: false },
  );
  let touchY;
  listen(
    root,
    "touchstart",
    (event) => {
      touchY = event.touches[0].clientY;
    },
    { passive: true },
  );
  listen(
    root,
    "touchmove",
    (event) => {
      if (touchY == null || event.touches.length !== 1) return;
      const y = event.touches[0].clientY;
      scrub((touchY - y) / 40);
      touchY = y;
    },
    { passive: true },
  );
  // Decode in parallel with the artwork, without scheduling any sources
  // or waiting for the soundtrack before showing the console.
  prepareMix();
  const artwork = [
    "night.jpg",
    "title.webp",
    "pressStart.png",
    "2.webp",
    "6.webp",
    "7.webp",
    "8.webp",
    "sanctum.webp",
    "passage.webp",
  ];
  const story = images(artwork, signal).then((art) => {
    signal.throwIfAborted();
    title.getContext("2d").drawImage(art.title, 0, 0);
    $("prompt").getContext("2d").drawImage(art.pressStart, 0, 0);
    Object.assign(A, art);
    return createStory(ctx, A, make, { clamp, S, u, mix, R, smooth }, face);
  });
  const device = hardware();
  const [{ render, avatar, passage, cues }] = await Promise.all([story, device]);
  signal.throwIfAborted();
  if (root.inert) return;
  resizeStage();
  ready = true;
  show(0);
  wake();
  root.dataset.renderer = hw ? "webgl" : "canvas";
  root.dataset.phase = "ready";

  function castOnPath() {
    if (root.inert || !started || !passage.strike()) return;
    // A cast returns control to the player, even when autoplay brought
    // Harry here. Space can explicitly restart autoplay after the hit.
    pause();
    paused = false;
    last = performance.now();
    wake();
    effect({ name: "charge", windup: release, v: 0.17, priority: 2 });
    show(position);
  }
  listen(root, "click", (event) => {
    if (!inStory) return;
    const { left, right, top, bottom } = game.getBoundingClientRect();
    if (event.clientX >= left && event.clientX <= right && event.clientY >= top && event.clientY <= bottom)
      castOnPath();
  });
  listen(window, "keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.key === "Tab") return;
    if (event.key === "Escape") return;
    if (event.code === "KeyX") {
      if (!event.repeat) castOnPath();
      return;
    }
    if (event.code === "KeyM") {
      if (started && !event.repeat) {
        silent = !silent;
        if (!silent) prepareMix();
        mixLevels();
      }
      return;
    }
    if (!startButton.hidden && (event.code === "Space" || event.key === "Enter")) {
      event.preventDefault();
      if (!event.repeat) pressStart();
      return;
    }
    const steps = {
      ArrowDown: 2,
      ArrowUp: -2,
      ArrowRight: 5,
      ArrowLeft: -5,
      PageDown: 10,
      PageUp: -10,
    };
    if (event.code === "Space" && !event.repeat) {
      if (playing) {
        pause();
        paused = true;
      } else play();
    } else if (event.key === "Home") jump(0);
    else if (event.key === "End") onComplete();
    else if (event.key in steps) scrub(steps[event.key], true);
    else return;
    event.preventDefault();
  });
  listen(document, "visibilitychange", () => {
    if (document.hidden) {
      hush();
      mixLevels();
      Ctx?.suspend().catch(() => {});
      cancelAnimationFrame(raf);
      raf = 0;
    } else {
      // Leave a manual pause alone and resume automatic motion at the
      // last painted frame, without advancing through hidden time.
      last = performance.now();
      if (playing) {
        playFrom = position;
        start = last;
      }
      if (!silent) prepareMix();
      wake();
    }
  });
  listen(window, "resize", () => {
    resizeStage();
    inStory = false;
    show(position);
  });
  if (hw) {
    listen(
      pane,
      "webglcontextlost",
      async () => {
        try {
          await fallback();
          if (signal.aborted || root.inert) return;
          drawWordmark(A.panel, false);
          root.dataset.renderer = "canvas";
          inStory = false;
          show(position);
          wake();
        } catch {
          if (!signal.aborted) onComplete();
        }
      },
      { once: true },
    );
  }
}

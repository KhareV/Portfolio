import * as T from "three";

// Print only decorative form chrome. Editable values never enter this canvas.
export function contactPrint(section, width, height) {
  const sheet = document.createElement("canvas");
  const ratio = Math.min(1.65, 1600 / width, 1800 / height);
  sheet.width = Math.round(width * ratio);
  sheet.height = Math.round(height * ratio);
  const ctx = sheet.getContext("2d");
  ctx.scale(ratio, ratio);
  const bounds = section.getBoundingClientRect();
  const rect = (node) => {
    const r = node.getBoundingClientRect();
    return {
      x: r.left - bounds.left,
      y: r.top - bounds.top - Math.max(0, bounds.height - height),
      w: r.width,
      h: r.height,
    };
  };
  ctx.fillStyle = "#040e19";
  ctx.fillRect(0, 0, width, height);
  /** @type {[number, number, string][]} */
  const aurora = [
    [0.16, 0.5, "#075949"],
    [0.55, 0.16, "#163f66"],
    [0.78, 0.76, "#283961"],
  ];
  for (const [x, y, color] of aurora) {
    const r = width * 0.56,
      g = ctx.createRadialGradient(
        x * width,
        y * height,
        0,
        x * width,
        y * height,
        r,
      );
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }
  function box(node, r, fill, stroke) {
    const b = rect(node);
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
  /** @param {CanvasTextAlign} align */
  function type(node, content, align = "left", inset = 0) {
    if (!node) return;
    const b = rect(node),
      s = getComputedStyle(node);
    ctx.font = s.fontWeight + " " + s.fontSize + " " + s.fontFamily;
    ctx.fillStyle = s.color;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    const words = content.split(/\s+/),
      lines = [];
    let line = "";
    for (const word of words) {
      if (line && ctx.measureText(line + " " + word).width > b.w - 2 * inset) {
        lines.push(line);
        line = word;
      } else line += (line ? " " : "") + word;
    }
    lines.push(line);
    const lh = parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.3;
    lines.forEach((v, i) =>
      ctx.fillText(
        v,
        b.x + (align === "center" ? b.w / 2 : inset),
        b.y + b.h / 2 + (i - (lines.length - 1) / 2) * lh,
      ),
    );
  }
  const form = section.querySelector("form");
  box(form.parentElement, 16, "#ffffff0e", "#ffffff33");
  section
    .querySelectorAll("h2,h2 + p")
    .forEach((n) => type(n, n.textContent, "center"));
  form.querySelectorAll("label span").forEach((n) => type(n, n.textContent));
  form.querySelectorAll("input,textarea").forEach((n) => {
    box(n, 8, "#ffffff0d", "#ffffff2c");
    const r = rect(n),
      style = getComputedStyle(n);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = style.fontWeight + " " + style.fontSize + " " + style.fontFamily;
    ctx.fillStyle = "#78838f";
    ctx.fillText(n.placeholder, r.x + 16, r.y + 13, Math.max(1, r.w - 32));
  });
  const send = form.querySelector("button");
  if (send) {
    box(send, 12, "#171f29", "#759d9e");
    type(send, send.textContent.trim(), "center");
  }
  const texture = new T.CanvasTexture(sheet);
  texture.colorSpace = T.SRGBColorSpace;
  const panel = rect(form.parentElement);
  texture.userData.panel = new T.Vector4(
    panel.x / width,
    1 - (panel.y + panel.h) / height,
    (panel.x + panel.w) / width,
    1 - panel.y / height,
  );
  return texture;
}

export function createCapture() {
  const uniforms = {
    sheet: { value: null },
    amount: { value: 0 },
    mouth: { value: new T.Vector2() },
    panel: { value: new T.Vector4() },
    size: { value: new T.Vector2() },
    alpha: { value: 0 },
  };
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    vertexShader: `varying vec2 tex;uniform vec2 size,mouth;uniform vec4 panel;uniform float amount;
    void main(){tex=uv;vec2 point=uv*size;
      vec2 corner=panel.zy;
      float lag=clamp(length((uv-corner)*vec2(.95,.8)),0.,1.);
      float glass=smoothstep(-.025,.025,min(min(uv.x-panel.x,panel.z-uv.x),min(uv.y-panel.y,panel.w-uv.y)));
      float delay=.26*lag + .17*(1.-glass);
      float t=smoothstep(delay,1.,amount);
      float arc=sin(t*3.141593);
      vec2 bent=mix(point,mouth,t);
      bent.y+=arc*size.y*(.055+.16*uv.y+.038*sin(uv.y*25.+uv.x*3.));
      bent.x+=arc*size.x*(.08*uv.y+.034*sin(uv.y*20.+t*4.));
      gl_Position=projectionMatrix*viewMatrix*vec4(bent,sin(t*3.14)*15.,1.);}`,
    fragmentShader: `uniform sampler2D sheet; uniform float alpha,amount;varying vec2 tex;
    void main(){vec3 c=texture2D(sheet,tex).rgb;float ribbon=pow(.5+.5*cos(tex.y*23.+sin(tex.x*7.)*1.7),18.);
      c+=vec3(.16,.69,.96)*ribbon*amount;float strands=mix(1.,smoothstep(.08,.45,.5+.5*cos(tex.y*70.+sin(tex.x*4.))),smoothstep(.44,.9,amount)*.88);
      gl_FragColor=vec4(c,alpha*strands);
      #include <colorspace_fragment>
    }`,
    side: T.DoubleSide,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(1, 1, 72, 42), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -3;
  return { mesh, uniforms };
}

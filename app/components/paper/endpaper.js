// Shared by the departing page and the sheet that unfolds from the crane.
// Gold ink catches a broad reflection from the window as each facet turns.
export const endpaperFragment = /* glsl */ `
  uniform sampler2D endpaper;
  uniform vec2 backCrop;
  vec3 printedBack(vec2 uv, vec3 n, vec3 viewPoint, vec3 roomLight) {
    // Keep the moon in frame even on the tall, narrow Home sheet.
    vec2 printUv = vec2(1. - uv.x, uv.y) * backCrop + (1. - backCrop) * vec2(.30, .5);
    vec3 ink = texture2D(endpaper, printUv).rgb;
    vec2 margin = min(uv, 1. - uv);
    float edge = min(margin.x, margin.y * .72);
    float aa = max(fwidth(edge), .0002);
    float border = 1. - smoothstep(.0005, .0005 + aa, min(abs(edge - .013), abs(edge - .017)));
    ink = mix(ink, vec3(.58, .35, .12), border * .82);
    float foil = smoothstep(.04, .39, ink.r - ink.b);
    vec3 halfLight = normalize(vec3(-.65, .55, .70) - normalize(viewPoint));
    float sheen = pow(max(dot(n, halfLight), 0.), 12.);
    return ink * mix(roomLight, vec3(1.), .65) * (.87 + .3 * abs(n.z))
      + foil * sheen * vec3(.86, .62, .28);
  }`;

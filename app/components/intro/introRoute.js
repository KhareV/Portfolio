// Camera route of the winter intro, ported 1:1 from Andrew Woan's "Demo
// Emotional Experiences" (MIT, see public/intro/PROVENANCE.md). The full demo
// rides one closed Catmull-Rom loop through four scenes; the portfolio intro
// plays only the daytime stretch from the snow field, through the blue house
// and the restaurant, into the restaurant's grey service tunnel. Where the demo
// shows a paper pirate canvas at the end of that tunnel, the intro opens a
// portal onto the live home page.
import * as THREE from "three";

export const INTRO_ASSET_BASE = "/intro";
export const WINTER_MODEL = `${INTRO_ASSET_BASE}/winter.glb`;
export const RESTAURANT_MODEL = `${INTRO_ASSET_BASE}/restaurant.glb`;
export const SKY_FACES = ["px", "nx", "py", "ny", "pz", "nz"].map(
  (face) => `${INTRO_ASSET_BASE}/sky/${face}.webp`,
);

// Route progress (0..1 along the demo's closed loop).
export const ROUTE_START = 0.5; // wide shot of the snow field and the blue house
export const ROUTE_REVEAL = 0.785; // the tunnel's far opening (now the home page) comes into view
export const ROUTE_TUNNEL_END = 0.819; // the restaurant (and its tunnel) is hidden past this point
export const ROUTE_END = 0.822; // where the camera settles once the portal fills the screen
// The arrival: the last stretch into the tunnel's opening. Scroll moves the
// camera more finely here and it glides more softly; the home page behind the
// opening grows to full size as it comes closer (centred on where the camera
// is heading), a soft light blooms from the opening, and the tunnel's walls
// dissolve into the page before the hand-off. All scroll-driven: it scrubs
// backwards just the same.
export const ARRIVAL = {
  // the page can be seen from here on (the portal is drawn from 0.755)
  pageFrom: 0.755,
  start: 0.786,
  scrollFactor: 0.5,
  progressLerp: 0.07,
  // the page: from PAGE_START_SCALE to full size
  zoom: [0.786, 0.814],
  pageStartScale: 0.82,
  // the tunnel dissolving
  fade: [0.811, 0.8188],
  // light from the opening
  bloom: [0.804, 0.8188],
  bloomPeak: 0.55,
};
// Where the camera leaves the tunnel: the page grows around this point.
export const ARRIVAL_FOCUS_PROGRESS = 0.8195;

// While the home page is still getting ready the visitor can walk the whole
// route but stops just short of the opening.
export const ROUTE_HOLD = 0.78;

// Input feel, identical to the demo at 60 fps (it lerped once per frame).
export const SCROLL_SPEED = 0.005; // progress per wheel notch (100 px)
export const TOUCH_MULTIPLIER = 0.3;
export const DRAG_MULTIPLIER = 0.2;
export const PROGRESS_LERP = 0.1;
export const POSITION_LERP = 0.1;
export const ROTATION_SLERP = 0.05;
export const MOUSE_LERP = 0.1;
export const MOUSE_POSITION_SENSITIVITY = 0.05;
export const MOUSE_ROTATION_SENSITIVITY = 0.05;

// Frame-rate independent form of `lerp(a, b, factor)` applied once per 60 Hz
// frame: identical at 60 fps, and no faster on 120 Hz displays.
export const frameFactor = (factor, delta) =>
  1 - Math.pow(1 - factor, Math.min(delta, 0.1) * 60);

export const cameraCurve = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(-1.052099, 0.829584, -50.777229),
    new THREE.Vector3(-6.579686, 0.829584, -58.459641),
    new THREE.Vector3(-16.323229, 0.829584, -60.708153),
    new THREE.Vector3(-25.410957, 0.829584, -59.209145),
    new THREE.Vector3(-31.208363, 0.829584, -47.842926),
    new THREE.Vector3(-31.208363, 0.829584, -36.510437),
    new THREE.Vector3(-29.319614, 0.829584, -22.479734),
    new THREE.Vector3(-28.24033, 0.829584, -10.607602),
    new THREE.Vector3(-21.494801, 0.829584, -0.624219),
    new THREE.Vector3(-10.836866, 0.829584, 1.264529),
    new THREE.Vector3(-3.173991, 0.527087, -1.304273),
    new THREE.Vector3(3.737109, 0.527087, -5.512709),
    new THREE.Vector3(5.077224, 0.527087, -11.86543),
    new THREE.Vector3(4.399514, 1.654118, -17.444349),
    new THREE.Vector3(3.968427, 1.370732, -22.734327),
    new THREE.Vector3(4.20915, 1.370732, -22.902386),
    new THREE.Vector3(4.044714, 0.89, -24.020878),
    new THREE.Vector3(3.454959, 0.89, -26.829981),
    new THREE.Vector3(1.747707, 0.89, -33.011375),
    new THREE.Vector3(0.276049, 0.89, -41.454048),
  ],
  true,
);

const rotationKey = (progress, x, y, z) => ({
  progress,
  quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)),
});

// Camera orientation keyframes (the demo's `rotationTargets`).
const rotationKeys = [
  rotationKey(
    0,
    -0.038597514321675644,
    0.8154055301533364,
    0.02810569163183589,
  ),
  rotationKey(
    0.055,
    2.2047942930161795,
    1.4880863769407249,
    -2.2064294165723446,
  ),
  rotationKey(0.13, 3.1256350302022784, 0.6934794117695023, -3.131391760460809),
  rotationKey(
    0.185,
    -3.138442697177022,
    0.11420021820989185,
    3.1412337081038175,
  ),
  rotationKey(0.29, 2.716034560839007, 0.6125063010299661, -2.8866760046635442),
  rotationKey(0.35, 2.976724257417679, -0.3910832069908284, 3.07825561005502),
  rotationKey(
    0.445,
    0.24981501181729196,
    -1.0564159428880338,
    0.21857968605933972,
  ),
  rotationKey(
    0.49,
    0.02730549341533425,
    -0.7803355469627675,
    0.019212315528106413,
  ),
  rotationKey(
    0.5449,
    0.1008607478753292,
    -0.348678967270152,
    0.03456329604717317,
  ),
  rotationKey(
    0.605,
    0.20214549564319423,
    0.22629958863925614,
    -0.04595168037361695,
  ),
  rotationKey(
    0.66,
    -0.047367870994332976,
    0.18159072541163052,
    0.008560565370711806,
  ),
  rotationKey(
    0.725,
    -0.05930000614915086,
    -0.009461218250415347,
    -0.0005617004302795479,
  ),
  rotationKey(
    0.79,
    -0.23765623993059345,
    0.29510340036685295,
    0.07033483063611501,
  ),
  rotationKey(
    0.815,
    0.007820434024873394,
    0.21127857159964955,
    -0.0016400568392306517,
  ),
  rotationKey(
    0.885,
    0.025055694703958784,
    0.010675691104635617,
    -0.0002675377577822383,
  ),
  rotationKey(
    0.96,
    -0.02578822350411628,
    0.1682548285691379,
    0.004319480209693675,
  ),
  rotationKey(
    1,
    -0.038597514321675644,
    0.8154055301533364,
    0.02810569163183589,
  ),
];

/** Writes the route's camera orientation at `progress` into `target`. */
export const getRouteRotation = (progress, target) => {
  for (let index = 0; index < rotationKeys.length - 1; index += 1) {
    const start = rotationKeys[index];
    const end = rotationKeys[index + 1];
    if (progress >= start.progress && progress <= end.progress) {
      const t = (progress - start.progress) / (end.progress - start.progress);
      return target.slerpQuaternions(start.quaternion, end.quaternion, t);
    }
  }
  return target.copy(rotationKeys[rotationKeys.length - 1].quaternion);
};

// World-space corners of the demo's pirate paper (`First_Paper_Baked` in
// Third_New-v3.glb), measured from the running demo. The portal takes its
// exact place: one flat 66 x 48 sheet behind the service tunnel that fills the
// whole view once the camera leaves the tunnel.
export const PORTAL_CORNERS = [
  new THREE.Vector3(-31.557, -24.818, -40.111),
  new THREE.Vector3(34.415, -24.818, -49.313),
  new THREE.Vector3(34.415, 23.396, -49.313),
  new THREE.Vector3(-31.557, 23.396, -40.111),
];

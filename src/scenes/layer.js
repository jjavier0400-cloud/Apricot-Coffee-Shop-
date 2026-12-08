import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { initLayerV1 } from "./layer-v1.js";

gsap.registerPlugin(ScrollTrigger);

// ── Settings you can change ────────────────────────────────────────────────
// "v2" = realistic tray + chopped pistachio crumbs (current).
// "v1" = the first tray + whole pistachios (old look, kept in layer-v1.js).
const LOOK = "v2";
// How many crumbs fall in total, and in how many "pinches" (clusters).
const CRUMB_COUNT = 74;
const CLUSTERS = 6;
// How much bigger crumbs look at the top of their fall (as if closer to the camera).
const FALL_SCALE = 2.2;
// ───────────────────────────────────────────────────────────────────────────

// Small seeded random generator: same "random" layout on every load,
// so the scene always looks the same and reverses exactly.
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Bell-curve random number (most values near 0, a few further out).
const gauss = (rand) => Math.sqrt(-2 * Math.log(rand() || 1e-9)) * Math.cos(2 * Math.PI * rand());
const between = (rand, a, b) => a + rand() * (b - a);

// 32 crumb pictures, sorted from biggest chunk (c01) to smallest speck (c32).
const crumbSrc = (n) => `/img/crumbs/c${String(n).padStart(2, "0")}.webp`;

// The baklava's top surface inside the tray image, as an ellipse in % of the image box.
// Measured from tray-v2; kept inside the pieces so nothing lands on the rim.
const SURFACE = { cx: 50.5, cy: 37.4, rx: 40, ry: 29 };

// Sizes in % of the tray's width. On a 756px-wide tray: tiny 3–6px, medium 7–12px, big 14–20px.
const TIERS = [
  { share: 0.68, min: 0.4, max: 0.8, sprites: [15, 32] }, // tiny specks
  { share: 0.25, min: 0.93, max: 1.6, sprites: [7, 21] }, // medium pieces
  { share: 0.07, min: 1.85, max: 2.65, sprites: [1, 9] }, // a few big chunks
];

function buildCrumbs(rand) {
  // Split the total into clusters of slightly different sizes.
  const weights = Array.from({ length: CLUSTERS }, () => between(rand, 0.8, 1.2));
  const total = weights.reduce((a, b) => a + b, 0);
  let left = CRUMB_COUNT;
  const sizes = weights.map((w, i) => {
    const n = i === CLUSTERS - 1 ? left : Math.round((w / total) * CRUMB_COUNT);
    left -= n;
    return n;
  });

  const crumbs = [];
  sizes.forEach((n, c) => {
    // Cluster centre: spread the clusters evenly over the tray (sunflower spiral).
    const r = Math.sqrt((c + 0.5) / CLUSTERS) * 0.8;
    const a = c * 2.39996 + rand() * 0.5;
    const ccx = SURFACE.cx + SURFACE.rx * r * Math.cos(a);
    const ccy = SURFACE.cy + SURFACE.ry * r * Math.sin(a);
    const clusterDrift = (rand() - 0.5) * 60; // the whole pinch drifts a little sideways

    for (let i = 0; i < n; i++) {
      // Landing spot: scattered around the cluster centre, but always on the baklava.
      let x, y;
      do {
        x = ccx + gauss(rand) * 3.6;
        y = ccy + gauss(rand) * 2.8;
      } while (((x - SURFACE.cx) / SURFACE.rx) ** 2 + ((y - SURFACE.cy) / SURFACE.ry) ** 2 >= 1);

      const u = rand();
      const tier = u < TIERS[0].share ? TIERS[0] : u < TIERS[0].share + TIERS[1].share ? TIERS[1] : TIERS[2];
      const depth = (y - (SURFACE.cy - SURFACE.ry)) / (2 * SURFACE.ry); // 0 back, 1 front
      crumbs.push({
        x, y, depth, cluster: c, tiny: tier === TIERS[0],
        src: crumbSrc(Math.floor(between(rand, tier.sprites[0], tier.sprites[1] + 1))),
        size: between(rand, tier.min, tier.max) * (0.85 + depth * 0.3), // further back = smaller
        rot: rand() * 360,                                  // resting angle
        spin: (rand() > 0.5 ? 1 : -1) * between(rand, 60, 200), // extra turn during the fall
        drift: clusterDrift + (rand() - 0.5) * 20,           // sideways drift in px
      });
    }
  });
  // Back ones first in the page, so front ones overlap them.
  return crumbs.sort((p, q) => p.y - q.y);
}

export function initLayer() {
  if (LOOK === "v1") return initLayerV1();

  const section = document.querySelector(".layer");
  const tray = section.querySelector(".layer__tray");
  const layer = section.querySelector(".layer__pistachios");
  const rand = mulberry32(166);
  const crumbs = buildCrumbs(rand);

  // On phones the tray is small, so tiny specks get a bit bigger to stay visible.
  const tinyBoost = () => (tray.offsetWidth < 560 ? 1.4 : 1);

  // Each crumb is three pieces:
  //  .crumb-shadow  soft shadow on the baklava
  //  .crumb         moves (falls) and stretches (motion blur)
  //  img            turns (rotation) and shrinks from "closer to the camera" to its resting size
  const items = crumbs.map((s) => {
    const shadow = document.createElement("span");
    shadow.className = "crumb-shadow";
    const el = document.createElement("span");
    el.className = "crumb";
    // Slight blur on the nearest and farthest crumbs (depth of field). Set once, never animated.
    if (s.depth < 0.15 || s.depth > 0.88) el.classList.add("crumb--soft");
    const img = document.createElement("img");
    img.src = s.src;
    img.alt = "";
    img.decoding = "async";
    el.append(img);
    layer.append(shadow, el);
    return { s, el, img, shadow };
  });

  // Resting (landed) state. This is also what reduced-motion users see.
  function placeAtRest() {
    const boost = tinyBoost();
    items.forEach(({ s, el, img, shadow }) => {
      const w = s.size * (s.tiny ? boost : 1);
      el.style.left = shadow.style.left = `${s.x}%`;
      el.style.top = shadow.style.top = `${s.y}%`;
      el.style.width = `${w}%`;
      shadow.style.width = `${w * 1.3}%`;
      // The crumb's bottom touches the landing spot; its shadow sits below-right (light is upper left).
      gsap.set(el, { xPercent: -50, yPercent: -80, transformOrigin: "50% 100%" });
      gsap.set(img, { rotation: s.rot });
      gsap.set(shadow, { xPercent: -38, yPercent: -30 });
    });
  }
  placeAtRest();
  window.addEventListener("resize", placeAtRest);

  const mm = gsap.matchMedia();
  mm.add("(prefers-reduced-motion: no-preference)", () => {
    const tl = gsap.timeline({
      defaults: { overwrite: false, immediateRender: true },
      scrollTrigger: {
        trigger: section,
        start: "top top",
        end: "+=150%", // pinned for about 1.5 screen heights
        pin: true,
        scrub: 0.6, // 0.6s of smoothing between the scroll and the animation
        invalidateOnRefresh: true,
      },
    });

    // Distance from the landing spot up to just above the top of the screen.
    const fallDistance = (el) => {
      const trayTop = tray.getBoundingClientRect().top - section.getBoundingClientRect().top;
      return trayTop + el.offsetTop + el.offsetHeight * 3 + 40;
    };

    // Clusters drop one after another, in a shuffled order.
    const order = Array.from({ length: CLUSTERS }, (_, i) => i).sort(() => rand() - 0.5);
    const clusterStart = {};
    const clusterFall = {};
    order.forEach((c, k) => {
      clusterStart[c] = 0.03 + (k / CLUSTERS) * 0.6 + rand() * 0.03;
      clusterFall[c] = between(rand, 0.26, 0.32);
    });

    items.forEach(({ s, el, img, shadow }) => {
      // Crumbs in one pinch leave the "hand" almost together; small differences
      // in speed stretch the pinch into a short stream on the way down.
      const start = clusterStart[s.cluster] + rand() * 0.015;
      const fall = clusterFall[s.cluster] + rand() * 0.025;

      // Fall: accelerate like gravity.
      tl.fromTo(el, { y: () => -fallDistance(el) }, { y: 0, duration: fall, ease: "power2.in" }, start);
      // Sideways drift settles out before landing.
      tl.fromTo(el, { x: s.drift }, { x: 0, duration: fall, ease: "power1.out" }, start);
      // Motion blur: stretch taller as it speeds up, snap back to normal just before it lands.
      tl.fromTo(el, { scaleY: 1, scaleX: 1 }, { scaleY: 1.5, scaleX: 0.9, duration: fall * 0.9, ease: "power2.in" }, start);
      tl.fromTo(el, { scaleY: 1.5, scaleX: 0.9 }, { scaleY: 1, scaleX: 1, duration: fall * 0.1, ease: "power1.out" }, start + fall * 0.9);
      // Starts bigger (closer to the camera, easier to see), shrinks to resting size; turns to its resting angle.
      tl.fromTo(img, { scale: FALL_SCALE, rotation: s.rot + s.spin }, { scale: 1, rotation: s.rot, duration: fall, ease: "power1.in" }, start);
      // Shadow grows and darkens as the crumb gets close. No bounce: it lands and stays.
      tl.fromTo(shadow, { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: fall * 0.5, ease: "power2.in" }, start + fall * 0.5);
    });

    // Hold the finished tray for the last part of the pin.
    tl.to({}, { duration: Math.max(0, 1 - tl.duration()) });

    return () => tl.kill();
  });
}

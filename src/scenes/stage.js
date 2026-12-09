import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollSmoother } from "gsap/ScrollSmoother";

gsap.registerPlugin(ScrollTrigger, ScrollSmoother);

// ── Settings you can change ────────────────────────────────────────────────
// How long the stage stays pinned, in screen heights. More = slower scrubbing.
const PIN_LENGTH = 4;
// Share of the pinned scroll that the camera push-in gets (the pour gets the rest).
const PUSH_SHARE = 0.65;
// ───────────────────────────────────────────────────────────────────────────

// The clip, cleaned up: 147 frames (the repeated ones were removed).
const FRAME_COUNT = 147;
// Last frame of the camera push-in (3.4 s into the original clip).
const PUSH_END = 82;
// Frames that come right after a removed repeat. The step into them is about
// 1.45 times a normal step, so they get 1.45 times the scroll distance.
const LONG_STEPS = new Set([24, 48, 72, 96, 120, 144]);
const LONG_STEP = 1.45;

const frameUrl = (set, i) => `/frames/pour-${set}/f${String(i).padStart(3, "0")}.webp`;

// Position of every frame on an even "motion" scale.
const pos = [0];
for (let k = 1; k < FRAME_COUNT; k++) pos[k] = pos[k - 1] + (LONG_STEPS.has(k) ? LONG_STEP : 1);

// Scroll progress (0..1) → frame number.
function frameAt(p) {
  let a, b, t;
  if (p <= PUSH_SHARE) { a = 0; b = PUSH_END; t = p / PUSH_SHARE; }
  else { a = PUSH_END; b = FRAME_COUNT - 1; t = (p - PUSH_SHARE) / (1 - PUSH_SHARE); }
  const target = pos[a] + t * (pos[b] - pos[a]);
  let k = a;
  while (k < b && pos[k + 1] <= target) k++;
  // Pick whichever neighbour is closer.
  if (k < b && target - pos[k] > pos[k + 1] - target) k++;
  return k;
}

// Where the 16:9 video sits on the screen. Wide screens: fill the screen (cover).
// Tall phone screens: 1.8x the screen width, centred a bit below the middle, so the
// tray still fills the width. The same rule is copied in stage.css for the first picture.
function videoRect(vw, vh) {
  if (vw / vh >= 1.2) {
    const s = Math.max(vw / 1920, vh / 1080);
    const w = 1920 * s, h = 1080 * s;
    return { x: (vw - w) / 2, y: (vh - h) / 2, w, h, feather: false };
  }
  const w = Math.min(vw * 1.8, (vh * 16) / 9);
  const h = (w * 9) / 16;
  return { x: (vw - w) / 2, y: vh * 0.56 - h / 2, w, h, feather: true };
}

export function initStage() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Reduced motion (or no JavaScript): the page keeps the plain, stacked layout from stage.css.
  if (reduce) return;
  document.documentElement.classList.add("js-motion");

  ScrollSmoother.create({
    wrapper: "#smooth-wrapper",
    content: "#smooth-content",
    smooth: 1, // seconds the page takes to catch up with the scroll wheel
    smoothTouch: 0.1,
  });

  const section = document.querySelector(".stage");
  const pin = section.querySelector(".stage__pin");
  const canvas = section.querySelector(".stage__canvas");
  const poster = section.querySelector(".stage__poster");
  const ctx = canvas.getContext("2d");

  // Phones get the 960-wide frames, everything else the 1920-wide ones.
  const set = window.innerWidth <= 760 ? 960 : 1920;
  const frames = new Array(FRAME_COUNT).fill(null); // { img, bg } once a frame is ready
  let current = 0;

  // The cream colour in this frame's top-right corner, so the canvas edges blend in.
  const probe = document.createElement("canvas");
  probe.width = probe.height = 1;
  const probeCtx = probe.getContext("2d", { willReadFrequently: true });
  function sampleBg(img) {
    const s = img.naturalWidth / 1920;
    probeCtx.drawImage(img, 1700 * s, 20 * s, 200 * s, 120 * s, 0, 0, 1, 1);
    const [r, g, b] = probeCtx.getImageData(0, 0, 1, 1).data;
    return { solid: `rgb(${r},${g},${b})`, clear: `rgba(${r},${g},${b},0)` };
  }

  // Nearest frame to i that has finished loading (so a fast scroll never shows a blank).
  function nearestReady(i) {
    for (let d = 0; d < FRAME_COUNT; d++) {
      if (frames[i - d]) return frames[i - d];
      if (frames[i + d]) return frames[i + d];
    }
    return null;
  }

  function draw() {
    const f = nearestReady(current);
    if (!f) return;
    const vw = canvas.clientWidth, vh = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(vw * dpr)) { canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const r = videoRect(vw, vh);
    ctx.fillStyle = f.bg.solid;
    ctx.fillRect(0, 0, vw, vh);
    ctx.drawImage(f.img, r.x, r.y, r.w, r.h);
    if (r.feather) {
      // Soften the top and bottom edges of the video into the background.
      // (Fade to the same cream at 0% opacity: plain "transparent" would fade through grey.)
      const band = r.h * 0.08;
      const top = ctx.createLinearGradient(0, r.y, 0, r.y + band);
      top.addColorStop(0, f.bg.solid); top.addColorStop(1, f.bg.clear);
      ctx.fillStyle = top; ctx.fillRect(0, r.y - 1, vw, band + 1);
      const bot = ctx.createLinearGradient(0, r.y + r.h - band, 0, r.y + r.h);
      bot.addColorStop(0, f.bg.clear); bot.addColorStop(1, f.bg.solid);
      ctx.fillStyle = bot; ctx.fillRect(0, r.y + r.h - band, vw, band + 1);
    }
  }

  const started = new Set();
  function load(i) {
    if (started.has(i)) return Promise.resolve();
    started.add(i);
    const img = new Image();
    img.decoding = "async";
    img.src = frameUrl(set, i);
    return img.decode().then(() => {
      frames[i] = { img, bg: sampleBg(img) };
      if (Math.abs(i - current) < 3) draw();
    }).catch(() => {});
  }

  // 1) The first frame straight away (it is the same picture as the poster), then hide the poster.
  load(0).then(() => { draw(); poster.classList.add("is-hidden"); });

  // 2) The rest after the page has loaded: a rough pass first (every 16th frame, then
  //    every 8th ...) so any scroll position has a close frame early, then fill the gaps.
  function loadRest() {
    const order = [];
    for (const step of [16, 8, 4, 2, 1]) for (let i = 0; i < FRAME_COUNT; i += step) if (!order.includes(i)) order.push(i);
    order.push(FRAME_COUNT - 1);
    let next = 0;
    const worker = () => (next < order.length ? load(order[next++]).then(worker) : null);
    for (let n = 0; n < 6; n++) worker(); // 6 downloads at a time
  }
  if (document.readyState === "complete") loadRest();
  else window.addEventListener("load", loadRest, { once: true });

  // ── Headlines ────────────────────────────────────────────────────────────
  const layerTitle = section.querySelector(".stage__title--layer");
  const copy = section.querySelector(".stage__copy");
  const pourTitle = section.querySelector(".stage__title--pour");
  // Split POUR into letters so they can rise one after another.
  const word = pourTitle.textContent;
  pourTitle.setAttribute("aria-label", word);
  pourTitle.innerHTML = [...word].map((c) => `<span class="ch" aria-hidden="true">${c}</span>`).join("");
  const letters = pourTitle.querySelectorAll(".ch");

  // One timeline, 1 unit long, scrubbed by the pinned scroll. 0 = top of the page, 1 = end of the pin.
  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: section,
      pin,
      start: "top top",
      end: () => `+=${PIN_LENGTH * window.innerHeight}`,
      scrub: true, // ScrollSmoother already smooths the scroll, so no extra lag here
      invalidateOnRefresh: true,
    },
  });

  // The video: a stand-in value from 0 to 1 that picks the frame.
  const play = { p: 0 };
  tl.to(play, {
    p: 1, duration: 1,
    onUpdate: () => {
      const i = frameAt(play.p);
      if (i !== current) { current = i; draw(); }
    },
  }, 0);

  // LAYER and the intro text drift up and fade while the camera pushes in.
  tl.to(copy, { autoAlpha: 0, y: -30, duration: 0.18, ease: "power1.in" }, 0.02);
  tl.to(layerTitle, { yPercent: -60, autoAlpha: 0, duration: 0.42, ease: "power1.in" }, 0.04);

  // POUR rises in letter by letter as the first drip appears (around 0.70).
  tl.fromTo(letters,
    { yPercent: 70, autoAlpha: 0 },
    { yPercent: 0, autoAlpha: 1, duration: 0.08, stagger: 0.015, ease: "power2.out" }, 0.67);
  // Then keeps drifting gently while the syrup pours, so nothing ever stands still.
  tl.fromTo(pourTitle, { y: 0 }, { y: -24, duration: 0.33 }, 0.67);

  window.addEventListener("resize", draw);
}

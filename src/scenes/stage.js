import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollSmoother } from "gsap/ScrollSmoother";
import { SIP_POS } from "./sip-motion.js";

gsap.registerPlugin(ScrollTrigger, ScrollSmoother);

// ── Settings you can change ────────────────────────────────────────────────
// How long the stage stays pinned, in screen heights. More = slower scrubbing.
// LAYER → POUR gets the first POUR_PIN screen heights, the SIP frames the rest.
const POUR_PIN = 4;
const SIP_PIN = 2;
const PIN_LENGTH = POUR_PIN + SIP_PIN;
// The timeline counts LAYER → POUR as 0..1 (all the settings below use that scale);
// SIP runs from 1 to SIP_END, so it gets SIP_PIN screen heights of scroll.
const SIP_END = 1 + SIP_PIN / POUR_PIN;
// Phones: during the first part of SIP the raised video eases back down to full screen.
const PHONE_DROP_FROM = 1, PHONE_DROP_TO = 1.12;
// Share of the pinned scroll that the camera push-in gets (the pour gets the rest).
const PUSH_SHARE = 0.65;
// The page opens on the high-res photo; it crossfades into the video over this share
// of the pin. The video holds on its first frame meanwhile, so the two never drift apart.
const FADE_SHARE = 0.04;
// Film grain: how many times a second the grain changes.
const GRAIN_FPS = 12;
// Phones and other tall screens: by this point of the pin the video has grown from the
// opening layout to fill the whole screen (so its soft edges are off-screen).
const PHONE_ZOOM_END = 0.25;
// Phones, during the pour: the video rises by this share of the screen height, so the syrup
// pool lands in the upper middle of the screen and the cream space below holds the text.
const PHONE_LIFT = 0.24;
const PHONE_LIFT_FROM = 0.66, PHONE_LIFT_TO = 0.8;
// Phones: the intro text comes back here, once the pool has formed.
const PHONE_COPY_AT = 0.88;
// Screens this wide or narrower count as phones (smaller frames, copy returns at the end).
const PHONE_MAX = 768;
// How many frames load right away, before the rest of the page has finished.
const FIRST_BATCH = 20;
// ───────────────────────────────────────────────────────────────────────────

// The POUR clip, cleaned up: 147 frames (the repeated ones were removed).
const POUR_COUNT = 147;
// The SIP clip, cleaned up the same way: 148 frames. They come straight after POUR's in one
// numbered list, so frame POUR_COUNT is SIP's first frame.
const SIP_COUNT = SIP_POS.length;
const FRAME_COUNT = POUR_COUNT + SIP_COUNT;
// Last frame of the camera push-in (3.4 s into the original clip).
const PUSH_END = 82;
// Frames that come right after a removed repeat. The step into them is about
// 1.45 times a normal step, so they get 1.45 times the scroll distance.
const LONG_STEPS = new Set([24, 48, 72, 96, 120, 144]);
const LONG_STEP = 1.45;

const isSip = (i) => i >= POUR_COUNT;
const frameUrl = (set, i) => isSip(i)
  ? `/frames/sip-${set}/f${String(i - POUR_COUNT).padStart(3, "0")}.webp`
  : `/frames/pour-${set}/f${String(i).padStart(3, "0")}.webp`;

// Position of every POUR frame on an even "motion" scale.
const pos = [0];
for (let k = 1; k < POUR_COUNT; k++) pos[k] = pos[k - 1] + (LONG_STEPS.has(k) ? LONG_STEP : 1);

// SIP: share of the SIP scroll (t, 0..1) → SIP frame number.
// The trick: the clip starts fast and slows to almost still, so spreading its frames evenly
// over the scroll would make it rush, then crawl. SIP_POS instead places each frame by how
// much the picture has changed up to that point (the running total of the difference
// between neighbouring frames). Scroll t asks for "t of the total change", and we find the
// frame sitting there, so every scroll pixel shows the same amount of movement.
function sipFrameAt(t) {
  // Binary search: the last frame whose position is at or before t.
  let lo = 0, hi = SIP_COUNT - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (SIP_POS[mid] <= t) lo = mid; else hi = mid - 1;
  }
  // Pick whichever neighbour is closer.
  if (lo < SIP_COUNT - 1 && t - SIP_POS[lo] > SIP_POS[lo + 1] - t) lo++;
  return lo;
}

// Timeline position (0..SIP_END) → frame number in the combined list.
function frameAt(p) {
  if (p > 1) return POUR_COUNT + sipFrameAt((p - 1) / (SIP_END - 1));
  let a, b, t;
  if (p <= FADE_SHARE) return 0;
  if (p <= PUSH_SHARE) { a = 0; b = PUSH_END; t = (p - FADE_SHARE) / (PUSH_SHARE - FADE_SHARE); }
  else { a = PUSH_END; b = POUR_COUNT - 1; t = (p - PUSH_SHARE) / (1 - PUSH_SHARE); }
  const target = pos[a] + t * (pos[b] - pos[a]);
  let k = a;
  while (k < b && pos[k + 1] <= target) k++;
  // Pick whichever neighbour is closer.
  if (k < b && target - pos[k] > pos[k + 1] - target) k++;
  return k;
}

// Fill the screen with the 16:9 video (cover), centred.
function coverRect(vw, vh) {
  const s = Math.max(vw / 1920, vh / 1080);
  const w = 1920 * s, h = 1080 * s;
  return { x: (vw - w) / 2, y: (vh - h) / 2, w, h };
}

// 0 before `from`, 1 after `to`, eased in and out in between.
function ramp(p, from, to) {
  const t = Math.min(1, Math.max(0, (p - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

// Where the 16:9 video sits on the screen.
// Wide screens: always fill the screen (cover).
// Tall screens (phones): it opens at 1.8x the screen width, centred a bit below the middle,
// exactly like the first photo (the same rule is in stage.css). During the push-in it grows
// smoothly to fill the whole screen, so the tray is full-bleed and the syrup falls from
// the very top of the screen. During the pour it rises (`lift`, 0..1) so the pool sits in
// the upper middle. `fadeTop` / `fadeBottom`: how strongly those edges are softened.
function videoRect(vw, vh, k, lift) {
  if (vw / vh >= 1.2) return { ...coverRect(vw, vh), fadeTop: 0, fadeBottom: 0 };
  const w0 = Math.min(vw * 1.8, (vh * 16) / 9), h0 = (w0 * 9) / 16;
  const a = { x: (vw - w0) / 2, y: vh * 0.56 - h0 / 2, w: w0, h: h0 };
  const b = coverRect(vw, vh);
  const mix = (u, v) => u + (v - u) * k;
  return {
    x: mix(a.x, b.x), y: mix(a.y, b.y) - lift * PHONE_LIFT * vh, w: mix(a.w, b.w), h: mix(a.h, b.h),
    fadeTop: 1 - k, fadeBottom: Math.max(1 - k, lift),
  };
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
  const ctx = canvas.getContext("2d");

  // Phones get the 960-wide frames, everything else the 1920-wide ones.
  const set = window.innerWidth <= PHONE_MAX ? 960 : 1920;
  const frames = new Array(FRAME_COUNT).fill(null); // { img, bg } once a frame is ready
  let current = 0; // the frame the scroll position asks for
  let zoom = 0; // phones: how far the video has grown to full screen
  let lift = 0; // phones: how far the video has risen during the pour
  // Test hook (only with ?debug in the address): which frame was asked for and which was drawn.
  const debug = /[?&]debug\b/.test(location.search) ? (window.__stage = { want: 0, drawn: -1, blank: 0 }) : null;

  // The cream colour in a plain corner of this frame, so the canvas edges blend in.
  // POUR: top-right. SIP: top-left (the cezve's handle reaches into the top-right).
  const probe = document.createElement("canvas");
  probe.width = probe.height = 1;
  const probeCtx = probe.getContext("2d", { willReadFrequently: true });
  function sampleBg(img, sip) {
    const s = img.naturalWidth / 1920;
    probeCtx.drawImage(img, (sip ? 20 : 1700) * s, 20 * s, 200 * s, 120 * s, 0, 0, 1, 1);
    const [r, g, b] = probeCtx.getImageData(0, 0, 1, 1).data;
    return { solid: `rgb(${r},${g},${b})`, clear: `rgba(${r},${g},${b},0)` };
  }

  // Nearest frame to i that has finished loading (so a fast scroll never shows a blank).
  // It looks inside the same scene first, so a SIP position never shows a POUR picture
  // (or the other way round) unless that scene has nothing loaded yet.
  function nearestReady(i) {
    const lo = isSip(i) ? POUR_COUNT : 0, hi = isSip(i) ? FRAME_COUNT - 1 : POUR_COUNT - 1;
    for (let d = 0; d <= hi - lo; d++) {
      if (i - d >= lo && frames[i - d]) return i - d;
      if (i + d <= hi && frames[i + d]) return i + d;
    }
    for (let d = 0; d < FRAME_COUNT; d++) {
      if (frames[i - d]) return i - d;
      if (frames[i + d]) return i + d;
    }
    return -1;
  }

  function draw() {
    const n = nearestReady(current);
    if (debug) { debug.want = current; debug.drawn = n; if (n < 0) debug.blank++; }
    // Nothing loaded yet: the canvas stays clear and the photo underneath shows.
    if (n < 0) return;
    const f = frames[n];
    const vw = canvas.clientWidth, vh = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // Resize the drawing surface when either the width or the height changed.
    const cw = Math.round(vw * dpr), ch = Math.round(vh * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const r = videoRect(vw, vh, zoom, lift);
    ctx.fillStyle = f.bg.solid;
    ctx.fillRect(0, 0, vw, vh);
    ctx.drawImage(f.img, r.x, r.y, r.w, r.h);
    // Soften the top and bottom edges of the video into the background. The soft bands
    // shrink to nothing when those edges are off-screen.
    // (Fade to the same cream at 0% opacity: plain "transparent" would fade through grey.)
    if (r.fadeTop > 0) {
      const band = r.h * 0.08 * r.fadeTop;
      const top = ctx.createLinearGradient(0, r.y, 0, r.y + band);
      top.addColorStop(0, f.bg.solid); top.addColorStop(1, f.bg.clear);
      ctx.fillStyle = top; ctx.fillRect(0, r.y - 1, vw, band + 1);
    }
    if (r.fadeBottom > 0) {
      const band = r.h * 0.1 * r.fadeBottom;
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
      frames[i] = { img, bg: sampleBg(img, isSip(i)) };
      if (Math.abs(i - current) < 3) draw();
    }).catch(() => {});
  }

  // One download queue, in this order:
  // 1) frame 0, then the first FIRST_BATCH frames, so the start of the push-in is ready at once;
  // 2) POUR's and SIP's last frames and SIP's first, so both scene ends are always ready;
  // 3) the rest of both scenes as a rough pass first (every 16th frame, then every 8th ...)
  //    so any scroll position soon has a close frame, then the gaps. Until a frame arrives,
  //    the nearest loaded one of the same scene is drawn in its place.
  const order = [];
  for (let i = 0; i < FIRST_BATCH; i++) order.push(i);
  order.push(POUR_COUNT - 1, POUR_COUNT, FRAME_COUNT - 1);
  for (const step of [16, 8, 4, 2, 1]) for (let i = 0; i < FRAME_COUNT; i += step) if (!order.includes(i)) order.push(i);
  let next = 0;
  const worker = () => (next < order.length ? load(order[next++]).then(worker) : null);
  // Start right away, but only 3 at a time while the photo is still downloading (it comes
  // first); 3 more once it has arrived.
  for (let n = 0; n < 3; n++) worker();
  const poster = section.querySelector(".stage__poster");
  const more = () => { for (let n = 0; n < 3; n++) worker(); };
  if (!poster || poster.complete) more();
  else { poster.addEventListener("load", more, { once: true }); poster.addEventListener("error", more, { once: true }); }

  // ── Headlines ────────────────────────────────────────────────────────────
  const layerTitle = section.querySelector(".stage__title--layer");
  const copy = section.querySelector(".stage__copy");
  const foot = section.querySelector(".stage__foot");
  const isPhone = window.matchMedia(`(max-width: ${PHONE_MAX}px)`).matches;
  const pourTitle = section.querySelector(".stage__title--pour");
  // Split POUR into letters so they can rise one after another.
  const word = pourTitle.textContent;
  pourTitle.setAttribute("aria-label", word);
  pourTitle.innerHTML = [...word].map((c) => `<span class="ch" aria-hidden="true">${c}</span>`).join("");
  const letters = pourTitle.querySelectorAll(".ch");

  // One timeline, scrubbed by the pinned scroll. 0 = top of the page, 1 = end of POUR,
  // SIP_END = end of SIP and of the pin.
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

  // The video: a stand-in value from 0 to SIP_END that picks the frame (POUR, then SIP).
  const play = { p: 0 };
  tl.to(play, {
    p: SIP_END, duration: SIP_END,
    onUpdate: () => {
      const i = frameAt(play.p);
      const z = ramp(play.p, FADE_SHARE, PHONE_ZOOM_END);
      // Phones: rises for the pour, comes back down as SIP begins.
      const l = isPhone ? ramp(play.p, PHONE_LIFT_FROM, PHONE_LIFT_TO) - ramp(play.p, PHONE_DROP_FROM, PHONE_DROP_TO) : 0;
      if (i !== current || z !== zoom || l !== lift) { current = i; zoom = z; lift = l; draw(); }
    },
  }, 0);

  // Photo → video crossfade at the very start.
  tl.fromTo(canvas, { autoAlpha: 0 }, { autoAlpha: 1, duration: FADE_SHARE }, 0);

  // LAYER and the intro text drift up and fade while the camera pushes in.
  tl.to(copy, { autoAlpha: 0, y: -30, duration: 0.18, ease: "power1.in" }, 0.02);
  // A soft cream fade along the bottom edge comes in during the push-in, so the stage
  // always ends in exactly the same cream as the section after it (no visible line).
  tl.fromTo(foot, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2 }, 0.3);
  // Phones: the intro text and buttons come back in the cream space under the raised
  // video, once the syrup pool has formed.
  if (isPhone) {
    tl.fromTo(copy, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.08, ease: "power2.out", immediateRender: false }, PHONE_COPY_AT);
  }
  tl.to(layerTitle, { yPercent: -60, autoAlpha: 0, duration: 0.42, ease: "power1.in" }, 0.04);

  // POUR rises in letter by letter as the first drip appears (around 0.70).
  tl.fromTo(letters,
    { yPercent: 70, autoAlpha: 0 },
    { yPercent: 0, autoAlpha: 1, duration: 0.08, stagger: 0.015, ease: "power2.out" }, 0.67);
  // Then keeps drifting gently while the syrup pours, so nothing ever stands still.
  tl.fromTo(pourTitle, { y: 0 }, { y: -24, duration: 0.33 }, 0.67);
  // As SIP begins, POUR drifts on up and fades out, well before the pin ends, so it never
  // slides up under the fixed Apricot logo. Scrolling back brings it back.
  tl.to(pourTitle, { y: -60, autoAlpha: 0, duration: 0.06, ease: "power1.in" }, 1);
  // Phones: the intro text that came back during the pour leaves the same way.
  if (isPhone) tl.to(copy, { autoAlpha: 0, y: -30, duration: 0.06, ease: "power1.in" }, 1);

  window.addEventListener("resize", draw);
  startGrain(section.querySelector(".stage__start .stage__grain"), pin);
}

// Animated film grain: a few random noise tiles, swapped and shifted GRAIN_FPS times a
// second, so no pattern ever holds still long enough to be seen. Runs only while on screen.
function startGrain(el, watch) {
  const SIZE = 160, TILES = 6;
  const tiles = Array.from({ length: TILES }, () => {
    const c = document.createElement("canvas");
    c.width = c.height = SIZE;
    const g = c.getContext("2d");
    const data = g.createImageData(SIZE, SIZE);
    for (let i = 0; i < data.data.length; i += 4) {
      // Sum of three randoms: soft bell-shaped grain around mid-grey.
      const v = ((Math.random() + Math.random() + Math.random()) / 3) * 255;
      data.data[i] = data.data[i + 1] = data.data[i + 2] = v;
      data.data[i + 3] = 255;
    }
    g.putImageData(data, 0, 0);
    return `url(${c.toDataURL()})`;
  });
  let visible = false, last = 0, n = 0;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(watch);
  const tick = (t) => {
    if (visible && t - last > 1000 / GRAIN_FPS) {
      last = t;
      n = (n + 1 + Math.floor(Math.random() * (TILES - 1))) % TILES; // never the same tile twice
      el.style.backgroundImage = tiles[n];
      el.style.backgroundPosition = `${Math.floor(Math.random() * SIZE)}px ${Math.floor(Math.random() * SIZE)}px`;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

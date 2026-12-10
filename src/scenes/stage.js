import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollSmoother } from "gsap/ScrollSmoother";
import { SIP_POS } from "./sip-motion.js";
import { PHONE_WARP } from "./phone-motion.js";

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
// SIP's first frames get extra scroll so its camera move starts gently out of POUR's still
// ending: frame 1 gets SIP_EASE_SLOW times its share, tapering back to normal by frame
// SIP_EASE_FRAMES.
const SIP_EASE_FRAMES = 10;
const SIP_EASE_SLOW = 4;
// Phones and other tall screens, during SIP: the video zooms out so the cup and the cezve
// both fit. At the end the screen width shows PHONE_SIP_SPAN source pixels (of 1920),
// with source point (PHONE_SIP_CX, PHONE_SIP_CY) at the middle of the screen: that is just
// right of the coffee stream, halfway down the pour. The space above and below the video is
// filled with the cream of the frame's own top and bottom edges.
const PHONE_SIP_SPAN = 960;
const PHONE_SIP_CX = 990, PHONE_SIP_CY = 450;
// How soft the video's top and bottom edges are at the end, as a share of its height.
// The top one is thin because the cezve's rim comes close to the frame's top edge.
const PHONE_SIP_BAND_TOP = 0.03, PHONE_SIP_BAND_BOTTOM = 0.08;
// Share of the pinned scroll that the camera push-in gets (the pour gets the rest).
const PUSH_SHARE = 0.65;
// The page opens on the high-res photo; it crossfades into the video over this share
// of the pin. The video holds on its first frame meanwhile, so the two never drift apart.
const FADE_SHARE = 0.04;
// Film grain: how many times a second the grain changes.
const GRAIN_FPS = 12;
// Phones and other tall screens: by this point of the pin the video has grown from the
// opening layout to fill the whole screen (so its soft edges are off-screen). It then
// stays full-screen through the pour.
const PHONE_ZOOM_END = 0.25;
// Screens this wide or narrower count as phones (they get the smaller frames).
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
// Ease-in: POUR ends almost still, and even movement would start SIP at full speed. So the
// first SIP_EASE_FRAMES steps are stretched (more scroll for the same change), most at the
// first step, then the list is rescaled to 0..1 again.
const sipPos = (() => {
  const step = SIP_POS.map((v, k) => (k ? v - SIP_POS[k - 1] : 0));
  for (let k = 1; k <= SIP_EASE_FRAMES; k++) {
    const left = (SIP_EASE_FRAMES - k + 1) / SIP_EASE_FRAMES; // 1 at the first step → 0.1 at the last
    step[k] *= 1 + (SIP_EASE_SLOW - 1) * left * left;
  }
  const out = [0];
  for (let k = 1; k < step.length; k++) out[k] = out[k - 1] + step[k];
  return out.map((v) => v / out[out.length - 1]);
})();

function sipFrameAt(t) {
  // Binary search: the last frame whose position is at or before t.
  let lo = 0, hi = SIP_COUNT - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (sipPos[mid] <= t) lo = mid; else hi = mid - 1;
  }
  // Pick whichever neighbour is closer.
  if (lo < SIP_COUNT - 1 && t - sipPos[lo] > sipPos[lo + 1] - t) lo++;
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

// Phones: timeline position → the position the video should show.
// Same idea as the SIP map, measured on the phone view itself: on a narrow screen the
// push-in (with its zoom to full screen) and SIP (with its zoom-out) change the picture
// unevenly, so each scene's table lists where the video should be after each equal slice of
// scroll. Between table points we interpolate in a straight line. The pour in between is
// left as it is.
function phoneWarp(p) {
  for (const seg of PHONE_WARP) {
    if (p <= seg.from || p >= seg.to) continue;
    const t = ((p - seg.from) / (seg.to - seg.from)) * (seg.at.length - 1);
    const j = Math.min(Math.floor(t), seg.at.length - 2), f = t - j;
    return seg.at[j] + (seg.at[j + 1] - seg.at[j]) * f;
  }
  return p;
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
// smoothly to fill the whole screen (`k`, 0..1), so the tray is full-bleed and the syrup
// falls from the very top of the screen, and stays that way through the pour. During SIP it
// zooms out (`m`, 0..1) to the end framing set by the PHONE_SIP_ settings.
// `bandTop` / `bandBottom`: height of the soft top and bottom edges, as a share of the video.
function videoRect(vw, vh, k, m) {
  if (vw / vh >= 1.2) return { ...coverRect(vw, vh), bandTop: 0, bandBottom: 0 };
  const mix = (u, v, t) => u + (v - u) * t;
  const w0 = Math.min(vw * 1.8, (vh * 16) / 9), h0 = (w0 * 9) / 16;
  const a = { x: (vw - w0) / 2, y: vh * 0.56 - h0 / 2, w: w0, h: h0 };
  const b = coverRect(vw, vh);
  // SIP end framing: never larger than full-screen.
  const s = Math.min(b.w / 1920, vw / PHONE_SIP_SPAN);
  const e = { x: vw / 2 - PHONE_SIP_CX * s, y: vh / 2 - PHONE_SIP_CY * s, w: 1920 * s, h: 1080 * s };
  const r = {};
  for (const key of ["x", "y", "w", "h"]) r[key] = mix(mix(a[key], b[key], k), e[key], m);
  r.bandTop = 0.08 * (1 - k) + PHONE_SIP_BAND_TOP * m;
  r.bandBottom = 0.1 * (1 - k) + PHONE_SIP_BAND_BOTTOM * m;
  return r;
}

export function initStage() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Reduced motion (or no JavaScript): the page keeps the plain, stacked layout from stage.css.
  if (reduce) return;
  document.documentElement.classList.add("js-motion");

  // Phones: the browser's address bar showing/hiding changes only the height; don't
  // recompute the whole scroll layout for that.
  ScrollTrigger.config({ ignoreMobileResize: true });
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

  // Phones get the 960-wide frames, everything else the 1920-wide ones. Checked again
  // whenever the width changes (see the resize handler at the end).
  const pickSet = () => (window.innerWidth <= PHONE_MAX ? 960 : 1920);
  let set = pickSet();
  // { img, bg } once a frame is ready. After a switch of frame set, the old set's pictures
  // stay here until the new set's ones replace them, so the canvas never goes blank.
  const frames = new Array(FRAME_COUNT).fill(null);
  let current = 0; // the frame the scroll position asks for
  let zoom = 0; // phones: how far the video has grown to full screen
  let sipZoom = 0; // phones: how far the video has zoomed out to the SIP end framing
  // Test hook (only with ?debug in the address): which frame was asked for and which was drawn.
  const debug = /[?&]debug\b/.test(location.search) ? (window.__stage = { want: 0, drawn: -1, blank: 0 }) : null;

  // The cream of this frame's plain edges, so the cream around the video blends in.
  // `top` fills above the video, `bottom` below it.
  // POUR: its top-right corner (always plain table) for both.
  // SIP: the strip along the frame's top edge and the strip along its bottom edge, across the
  // part phones see at the end (source x 510–1470). Objects pass through those strips (the
  // cezve's rim, baklava, the saucer's shadow), so only plain-cream pixels are averaged:
  // bright, and warm but not strongly coloured.
  const probe = document.createElement("canvas");
  probe.width = 96; probe.height = 4;
  const probeCtx = probe.getContext("2d", { willReadFrequently: true });
  function cream(img, x, y, w, h) {
    const s = img.naturalWidth / 1920;
    probeCtx.drawImage(img, x * s, y * s, w * s, h * s, 0, 0, 96, 4);
    const d = probeCtx.getImageData(0, 0, 96, 4).data;
    let r = 0, g = 0, b = 0, n = 0, R = 0, G = 0, B = 0;
    for (let i = 0; i < d.length; i += 4) {
      R += d[i]; G += d[i + 1]; B += d[i + 2];
      if (d[i] > 200 && d[i] - d[i + 2] > 15 && d[i] - d[i + 2] < 50) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    }
    // No plain cream at all in the strip: fall back to its plain average.
    if (!n) { n = d.length / 4; r = R; g = G; b = B; }
    [r, g, b] = [r / n, g / n, b / n].map(Math.round);
    return { solid: `rgb(${r},${g},${b})`, clear: `rgba(${r},${g},${b},0)` };
  }
  function sampleBg(img, sip) {
    if (!sip) { const c = cream(img, 1700, 20, 200, 120); return { top: c, bottom: c }; }
    return { top: cream(img, 510, 0, 960, 12), bottom: cream(img, 510, 1056, 960, 24) };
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
    const r = videoRect(vw, vh, zoom, sipZoom);
    // Flat cream above and below the video, each matching that edge of the frame.
    const mid = r.y + r.h / 2;
    ctx.fillStyle = f.bg.top.solid; ctx.fillRect(0, 0, vw, mid);
    ctx.fillStyle = f.bg.bottom.solid; ctx.fillRect(0, mid, vw, vh - mid);
    ctx.drawImage(f.img, r.x, r.y, r.w, r.h);
    // Soften the top and bottom edges of the video into that cream. The soft bands
    // shrink to nothing when those edges are off-screen.
    // (Fade to the same cream at 0% opacity: plain "transparent" would fade through grey.)
    if (r.bandTop > 0) {
      const band = r.h * r.bandTop;
      const top = ctx.createLinearGradient(0, r.y, 0, r.y + band);
      top.addColorStop(0, f.bg.top.solid); top.addColorStop(1, f.bg.top.clear);
      ctx.fillStyle = top; ctx.fillRect(0, r.y - 1, vw, band + 1);
    }
    if (r.bandBottom > 0) {
      const band = r.h * r.bandBottom;
      const bot = ctx.createLinearGradient(0, r.y + r.h - band, 0, r.y + r.h);
      bot.addColorStop(0, f.bg.bottom.clear); bot.addColorStop(1, f.bg.bottom.solid);
      ctx.fillStyle = bot; ctx.fillRect(0, r.y + r.h - band, vw, band + 1);
    }
  }

  // `round` goes up by one each time the frame set changes, so downloads still running for
  // the old set are ignored when they finish.
  let started = new Set(), round = 0;
  function load(i) {
    if (started.has(i)) return Promise.resolve();
    started.add(i);
    const mine = round;
    const img = new Image();
    img.decoding = "async";
    img.src = frameUrl(set, i);
    return img.decode().then(() => {
      if (mine !== round) return;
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
  const worker = (r) => (r === round && next < order.length ? load(order[next++]).then(() => worker(r)) : null);
  // Start right away, but only 3 at a time while the photo is still downloading (it comes
  // first); 3 more once it has arrived.
  for (let n = 0; n < 3; n++) worker(round);
  const poster = section.querySelector(".stage__poster");
  const more = () => { for (let n = 0; n < 3; n++) worker(round); };
  if (!poster || poster.complete) more();
  else { poster.addEventListener("load", more, { once: true }); poster.addEventListener("error", more, { once: true }); }
  // The width crossed PHONE_MAX: download the other set, in the same order, 6 at a time.
  function switchSet(s) {
    set = s; round++; started = new Set(); next = 0;
    for (let n = 0; n < 6; n++) worker(round);
  }

  // ── Headlines ────────────────────────────────────────────────────────────
  const layerTitle = section.querySelector(".stage__title--layer");
  const copy = section.querySelector(".stage__copy");
  const foot = section.querySelector(".stage__foot");
  const pourTitle = section.querySelector(".stage__title--pour");
  // Split POUR into letters so they can rise one after another.
  const word = pourTitle.textContent;
  pourTitle.setAttribute("aria-label", word);
  pourTitle.innerHTML = [...word].map((c) => `<span class="ch" aria-hidden="true">${c}</span>`).join("");
  const letters = pourTitle.querySelectorAll(".ch");

  // Horizontal centring is GSAP's job here, in percent of each element's own width, so it
  // stays right at any size. (GSAP writes its own transform on everything it animates,
  // which replaces the stylesheet's translateX(-50%); if it isn't told the centring, it
  // keeps whatever offset it found at load, which breaks after a resize.)
  // gsap.matchMedia re-runs this when the screen crosses the phone breakpoint.
  gsap.matchMedia().add(
    { phone: `(max-width: ${PHONE_MAX}px)`, wide: `(min-width: ${PHONE_MAX + 1}px)` },
    ({ conditions }) => {
      gsap.set(layerTitle, { x: 0, xPercent: -50 }); // centred at every width
      // POUR and the intro text: centred on phones, at the left margin on wider screens.
      gsap.set([pourTitle, copy], { x: 0, xPercent: conditions.phone ? -50 : 0 });
    },
  );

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
  // Show the video at timeline position p. Phones and other tall screens first pass p
  // through phoneWarp (see phone-motion.js), so their camera moves and zooms change the
  // picture evenly per scroll pixel; `raw` skips that (used only to measure it).
  // `force` redraws even if nothing changed (after a resize).
  function show(p, raw, force) {
    const tall = canvas.clientWidth / canvas.clientHeight < 1.2;
    const q = tall && !raw ? phoneWarp(p) : p;
    const i = frameAt(q);
    const z = ramp(q, FADE_SHARE, PHONE_ZOOM_END);
    // Phones: zoom out to the SIP end framing, spread over all of SIP.
    const m = ramp(q, 1, SIP_END);
    if (force || i !== current || z !== zoom || m !== sipZoom) { current = i; zoom = z; sipZoom = m; draw(); }
  }
  if (debug) {
    debug.show = show;
    // Which frame set is in use, how many of its frames have arrived, the canvas size, and
    // whether the phone mapping and framing are active.
    debug.info = () => ({
      set, loaded: frames.filter((f) => f && f.img.src.includes(`-${set}/`)).length,
      canvas: [canvas.width, canvas.height], css: [canvas.clientWidth, canvas.clientHeight],
      phoneMapping: canvas.clientWidth / canvas.clientHeight < 1.2, zoom: +zoom.toFixed(3), sipZoom: +sipZoom.toFixed(3), frame: current,
    });
  }
  tl.to(play, { p: SIP_END, duration: SIP_END, onUpdate: () => show(play.p) }, 0);

  // Photo → video crossfade at the very start.
  tl.fromTo(canvas, { autoAlpha: 0 }, { autoAlpha: 1, duration: FADE_SHARE }, 0);

  // LAYER and the intro text drift up and fade while the camera pushes in.
  tl.to(copy, { autoAlpha: 0, y: -30, duration: 0.18, ease: "power1.in" }, 0.02);
  // A soft cream fade along the bottom edge comes in during the push-in, so the stage
  // always ends in exactly the same cream as the section after it (no visible line).
  tl.fromTo(foot, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2 }, 0.3);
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

  // Resizing.
  // 1) The canvas redraws whenever its displayed size changes (draw() resizes its drawing
  //    surface to match). Watching the canvas itself, not the window, matters: ScrollTrigger
  //    re-sizes the pinned screen a moment after the window's resize event.
  // 2) When the WIDTH has changed, 200 ms after the last resize event: pick the frame set
  //    for the new width, and work out again which frame, zoom and phone framing this scroll
  //    position needs (a phone and a wide screen show the same scroll position differently).
  //    Height-only changes (a phone's address bar) stop at 1).
  new ResizeObserver(() => draw()).observe(canvas);
  let lastWidth = window.innerWidth, settle = 0;
  window.addEventListener("resize", () => {
    if (window.innerWidth === lastWidth) return;
    clearTimeout(settle);
    settle = setTimeout(() => {
      lastWidth = window.innerWidth;
      const s = pickSet();
      if (s !== set) switchSet(s);
      show(play.p, false, true);
    }, 200);
  });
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

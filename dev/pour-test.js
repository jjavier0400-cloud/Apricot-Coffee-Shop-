// Pour test (dev only): copper pitcher, syrup stream, landing pool and syrup reveal, scrubbed by scroll.
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

// ── Settings ───────────────────────────────────────────────────────────────
// Stream width, in stack-photo units (the stack is 1000 wide). Pick with ?stream=thin in the address bar.
const WIDTHS = {
  wide: { top: 60, bottom: 40 },
  thin: { top: 45, bottom: 28 },
};
const STREAM = new URLSearchParams(location.search).get("stream") === "thin" ? "thin" : "wide";
const W = WIDTHS[STREAM];

const SVG_NS = "http://www.w3.org/2000/svg";
const POOL = { x: 600, y: 152 };   // where the stream lands (the pool in the syrup photo)
const TIP = { x: 668, y: -195 };   // the pitcher's spout tip
const TILT = -20;                  // extra pitcher rotation while pouring (degrees, minus = tips forward)
const PITCHER_W = 680;             // pitcher width in stack units (image is 1666 x 1934 px, tip at 8, 1246)
const K = PITCHER_W / 1666;        // stack units per pitcher pixel

// The spout, measured from the pitcher image (pixels): for rows going up from the tip,
// where the lip's outer rim (a) and its underside (b) are. The syrup film sits between them.
const LIP_ROWS = [[1246, 10, 64], [1226, 12, 83], [1206, 18, 104], [1186, 25, 128], [1166, 34, 156], [1146, 44, 191], [1126, 55, 237]];

const section = document.querySelector(".pour");
const svg = section.querySelector(".pour__svg");

// ── 1. Draw the stream ─────────────────────────────────────────────────────
// Pitcher pixel → stack units, with the pitcher tilted as it is while pouring.
function fromPitcher(px, py) {
  const lx = (px - 8) * K, ly = (py - 1246) * K;
  const r = (TILT * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  return { x: TIP.x + lx * c - ly * s, y: TIP.y + lx * s + ly * c };
}

// The spout's underside, in stack units, from the tip going up (the syrup clings to it).
const UNDERSIDE = LIP_ROWS.map(([py, , b]) => fromPitcher(b - 6, py));
const TOP_HW = W.top / 2;

// Falling part: its left edge starts exactly at the tip; it drifts left and turns vertical as it falls.
const FALL_H = POOL.y - TIP.y;
const START_X = TIP.x + TOP_HW;                // centre of the stream just under the tip
const DRIFT = (POOL.x - START_X) / (FALL_H / 2); // makes the curve end exactly on the pool
function centre(y) {
  const s = (y - TIP.y) / FALL_H;               // 0 at the tip → 1 at the pool
  return START_X + DRIFT * FALL_H * (s - (s * s) / 2) + 1.5 * Math.sin(y / 70);
}

// Half the width of the falling stream. d = distance below the tip.
function fallHalfWidth(d, y) {
  const s = Math.min(1, d / FALL_H);
  let hw = TOP_HW + (W.bottom / 2 - TOP_HW) * Math.pow(s, 0.6); // narrows as it falls
  hw *= 1 + 0.15 * Math.exp(-d / 18);                               // a bit wider right off the lip, necks in fast
  hw *= 1 + 0.07 * Math.sin(y / 53) + 0.05 * Math.sin(y / 23.7 + 2) + 0.03 * Math.sin(y / 9.3 + 1); // uneven
  if (d > FALL_H - 30) hw += ((d - (FALL_H - 30)) / 30) * (W.bottom / 2) * 0.5; // spreads into the pool
  return hw;
}

const ATTACH_D = 22; // below this distance from the tip, the right edge curves up to cling to the underside

function streamShape() {
  // Cross-sections of the falling stream, top to bottom: centre, left side, right side.
  const pts = [];
  for (let y = TIP.y; y <= POOL.y + 4; y += 3) pts.push({ x: centre(y), y });
  const fall = pts.map((p, i) => {
    const q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)];
    const len = Math.hypot(q.x - o.x, q.y - o.y) || 1;
    const nx = -(q.y - o.y) / len, ny = (q.x - o.x) / len;   // points to the stream's left
    const d = p.y - TIP.y, hw = fallHalfWidth(d, p.y);
    return { c: [p.x, p.y], l: [p.x + nx * hw, p.y + ny * hw], r: [p.x - nx * hw, p.y - ny * hw], d };
  });

  // Where the right edge meets the underside: the first underside point at least as far right as the stream.
  const R0 = fall[0].r;
  const ui = Math.max(1, UNDERSIDE.findIndex((u) => u.x >= R0[0] - 4));
  const U = UNDERSIDE[ui > 0 ? ui : UNDERSIDE.length - 1];
  // Curve controls: leave the stream going up, arrive along the underside (like a liquid edge).
  const C1 = [R0[0], R0[1] + 4];
  const below = UNDERSIDE[Math.max(0, UNDERSIDE.indexOf(U) - 1)];
  const C2 = [U.x + (below.x - U.x) * 0.9, U.y + (below.y - U.y) * 0.9];
  const lower = fall.filter((p) => p.d >= ATTACH_D);
  const A = lower[0].r;                                        // right edge where it starts to curve up

  const xy = ([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`;
  const line = (arr) => arr.map(xy).join(" L");
  // Right edge, bottom → top, curving up into the underside (that end is hidden behind the pitcher).
  const rightUp = `L${line(lower.map((p) => p.r).reverse())} C${xy(C1)} ${xy(C2)} ${xy([U.x, U.y])}`;
  const rightDown = `M${xy([U.x, U.y])} C${xy(C2)} ${xy(C1)} ${xy(A)} L${line(lower.map((p) => p.r))}`;
  // Back to the tip through the inside of the spout (also hidden).
  const inside = fromPitcher(60, 1186);

  const across = (p, k) => {               // part-way from the centre to a side (k > 0 left, k < 0 right)
    const side = k >= 0 ? p.l : p.r, f = Math.abs(k);
    return [p.c[0] + (side[0] - p.c[0]) * f, p.c[1] + (side[1] - p.c[1]) * f];
  };
  // A band between two "across" positions; it tapers to nothing at the tip, so it has no hard top edge.
  const taper = (p) => { const t = Math.min(1, p.d / 30); return t * t * (3 - 2 * t); };
  const band = (list, kL, kR) =>
    `M${line(list.map((p) => across(p, kL * taper(p))))} L${line(list.map((p) => across(p, kR * taper(p))).reverse())} Z`;

  // Film on the silver lip: from up the spout down to the tip, sides following the lip.
  const filmL = LIP_ROWS.slice().reverse().map(([py, a, b]) => fromPitcher(a + (b - a) * 0.12, py));
  const filmR = LIP_ROWS.map(([py, a, b]) => fromPitcher(a + (b - a) * 0.55, py));
  const film = `M${line(filmL.map((p) => [p.x, p.y]))} L${xy([TIP.x, TIP.y])} L${line(filmR.map((p) => [p.x, p.y]))} Z`;

  return {
    body: `M${xy([TIP.x, TIP.y])} L${line(fall.map((p) => p.l))} ${rightUp} L${xy([inside.x, inside.y])} Z`,
    core: band(fall, 0.55, -0.12),       // lighter centre, leaning to the lit (left) side
    edge: `M${line(fall.map((p) => p.l))} ${rightDown}`,
    highlight: `M${line(fall.filter((p) => p.d > 8 && p.d < FALL_H - 20).map((p) => across(p, 0.45)))}`,
    film,
  };
}
const shape = streamShape();
svg.querySelector(".js-stream").setAttribute("d", shape.body);
svg.querySelector(".js-stream-core").setAttribute("d", shape.core);
svg.querySelector(".js-stream-edge").setAttribute("d", shape.edge);
svg.querySelector(".js-stream-hl").setAttribute("d", shape.highlight);
svg.querySelector(".js-film").setAttribute("d", shape.film);

// Put the pitcher at the tip (at its size), and fade the film in from the top of the spout.
const pitcher = svg.querySelector(".js-pitcher");
const pImg = pitcher.querySelector("image");
pImg.setAttribute("width", PITCHER_W);
pImg.setAttribute("height", 1934 * K);
pImg.setAttribute("x", -8 * K);
pImg.setAttribute("y", -1246 * K);
const setTilt = (deg) => pitcher.setAttribute("transform", `translate(${TIP.x} ${TIP.y}) rotate(${deg})`);
setTilt(TILT);
const FILM_TOP = fromPitcher(100, 1126).y;   // top of the film on the lip
const fade = svg.querySelector(".js-lip-fade-grad");
fade.setAttribute("y1", FILM_TOP);
fade.setAttribute("y2", (FILM_TOP + TIP.y) / 2); // only the top half of the film fades
const POOL_RX = W.bottom * 2, POOL_RY = W.bottom * 0.52;
const poolEl = svg.querySelector(".js-pool");
poolEl.setAttribute("rx", POOL_RX);
poolEl.setAttribute("ry", POOL_RY);

// ── 2. Scroll animation (only when the visitor allows motion) ──────────────
// Without it, the page shows the finished state written above.
const mm = gsap.matchMedia();
mm.add("(prefers-reduced-motion: no-preference)", () => {
  const clip = svg.querySelector(".js-stream-clip");
  const head = svg.querySelector(".js-head");
  const coat = svg.querySelector(".js-coat");
  const hl = svg.querySelector(".js-stream-hl");
  const beads = svg.querySelector(".js-beads");
  const CLIP_TOP = FILM_TOP - 4;
  clip.setAttribute("y", CLIP_TOP);

  const tl = gsap.timeline({
    defaults: { immediateRender: true },
    scrollTrigger: {
      trigger: section,
      start: "top top",
      end: "+=150%",   // pinned for about 1.5 screen heights
      pin: true,
      scrub: 0.6,
      invalidateOnRefresh: true,
    },
  });

  // 0 → LEAD: the pitcher tips forward into the pour (it turns around its spout tip).
  const LEAD = 0.1;
  const tilt = { deg: -6 };
  tl.fromTo(tilt, { deg: -6 }, { deg: TILT, duration: LEAD, ease: "power1.inOut", onUpdate: () => setTilt(tilt.deg) }, 0);

  // Syrup runs over the lip, then falls to the pool, speeding up like gravity.
  const FALL = 0.2;
  tl.fromTo(clip, { attr: { height: 0 } },
    { attr: { height: POOL.y + 8 - CLIP_TOP }, duration: FALL, ease: "power2.in" }, LEAD - 0.02);
  // Rounded leading drop at the front of the stream, following the curve; removed when it lands.
  const drop = { y: TIP.y };
  const placeDrop = () => { head.setAttribute("cx", centre(drop.y)); head.setAttribute("cy", drop.y); };
  tl.fromTo(drop, { y: TIP.y }, { y: POOL.y, duration: FALL * 0.9, ease: "power2.in", onUpdate: placeDrop }, LEAD + FALL * 0.1);
  tl.fromTo(head, { attr: { rx: W.top * 0.42, ry: W.top * 0.55 } }, { attr: { rx: W.bottom * 0.5, ry: W.bottom * 0.7 }, duration: FALL * 0.9 }, LEAD + FALL * 0.1);
  tl.to(head, { attr: { rx: 0, ry: 0 }, duration: 0.01 }, LEAD + FALL);

  // Highlight slides down the stream the whole time, so it looks like it's flowing.
  tl.fromTo(hl, { attr: { "stroke-dashoffset": 0 } }, { attr: { "stroke-dashoffset": -2600 }, duration: 1, ease: "none" }, 0);

  // Small pool spreads where it lands.
  tl.fromTo(poolEl, { attr: { rx: 0, ry: 0 } }, { attr: { rx: POOL_RX, ry: POOL_RY }, duration: 0.14, ease: "power2.out" }, LEAD + FALL - 0.01);

  // Syrup coat spreads out from the pool over the top piece.
  tl.fromTo(coat, { attr: { rx: 0, ry: 0 } }, { attr: { rx: 560, ry: 290 }, duration: 0.4, ease: "power1.out" }, LEAD + FALL + 0.02);

  // Drips run DOWN: each strip grows from its top edge to its end, slow at first then faster,
  // with a glossy bead travelling at its tip.
  const starts = [0.6, 0.54, 0.48, 0.42]; // left → right; the right one (nearest the pool) goes first
  svg.querySelectorAll(".js-drip").forEach((rect, i) => {
    const top = +rect.dataset.top, bottom = +rect.dataset.bottom, x = +rect.dataset.x;
    const len = bottom - top;
    const start = starts[i], dur = 0.3;
    tl.fromTo(rect, { attr: { height: 0 } }, { attr: { height: len }, duration: dur, ease: "power1.in" }, start);

    const bead = document.createElementNS(SVG_NS, "ellipse");
    bead.setAttribute("rx", "9");
    bead.setAttribute("ry", "12");
    beads.append(bead);
    // The right-hand drip leans a little to the left as it falls.
    const x2 = i === 3 ? 890 : x;
    const x1 = i === 3 ? 912 : x;
    tl.fromTo(bead, { attr: { cx: x1, cy: top + 6 } },
      { attr: { cx: x2, cy: bottom - 14 }, duration: dur, ease: "power1.in" }, start);
    tl.fromTo(bead, { opacity: 0 }, { opacity: 1, duration: 0.03 }, start);
    tl.to(bead, { opacity: 0, duration: 0.04 }, start + dur - 0.02); // the photo's own drip end takes over
  });

  // Hold the finished pour for the rest of the pin.
  tl.to({}, { duration: Math.max(0, 1 - tl.duration()) });
  return () => { tl.kill(); setTilt(TILT); };
});

// For the dev viewport page: report progress.
window.pourProgress = () => ScrollTrigger.getAll()[0]?.progress;

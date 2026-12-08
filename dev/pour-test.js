// Pour test (dev only): syrup stream, landing pool and syrup reveal, scrubbed by scroll.
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = "http://www.w3.org/2000/svg";
const POOL = { x: 600, y: 152 };  // where the stream lands (the pool in the syrup photo)
const STREAM_TOP = -4000;         // far above the stack, so the stream always starts off-screen

const section = document.querySelector(".pour");
const stack = section.querySelector(".pour__stack");
const svg = section.querySelector(".pour__svg");

// ── 1. Draw the stream: thin, uneven width, slight sway ────────────────────
// Falling syrup gets thinner as it speeds up, so it is ~19 units wide at the top and ~11
// near the bottom, with small irregular bulges, then widens a little where it hits the pool.
function streamShape() {
  const left = [], right = [], hl = [];
  const bottom = POOL.y + 4;
  for (let y = STREAM_TOP; y <= bottom; y += 12) {
    const t = (y - STREAM_TOP) / (bottom - STREAM_TOP);           // 0 top → 1 bottom
    const cx = POOL.x + 2.5 * Math.sin(y / 90);                     // gentle sway
    // Three waves at unrelated lengths, so the bulges never repeat in a regular pattern.
    let hw = 9.5 - 4 * t + 0.9 * Math.sin(y / 53) + 0.7 * Math.sin(y / 23.7 + 2) + 0.4 * Math.sin(y / 9.3 + 1); // half width
    if (y > bottom - 30) hw += ((y - (bottom - 30)) / 30) * 7;      // flare into the pool
    left.push([cx - hw, y]);
    right.push([cx + hw, y]);
    hl.push([cx - hw * 0.45, y]);                                    // highlight: left side (light from upper left)
  }
  const pts = (arr) => arr.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" L");
  return {
    body: `M${pts(left)} L${pts(right.reverse())} Z`,
    highlight: `M${pts(hl.slice(0, -3))}`,
  };
}
const shape = streamShape();
svg.querySelector(".js-stream").setAttribute("d", shape.body);
svg.querySelector(".js-stream-hl").setAttribute("d", shape.highlight);

// ── 2. Scroll animation (only when the visitor allows motion) ──────────────
// Without it, the page shows the finished state written in the HTML.
const mm = gsap.matchMedia();
mm.add("(prefers-reduced-motion: no-preference)", () => {
  const clip = svg.querySelector(".js-stream-clip");
  const head = svg.querySelector(".js-head");
  const pool = svg.querySelector(".js-pool");
  const coat = svg.querySelector(".js-coat");
  const hl = svg.querySelector(".js-stream-hl");
  const beads = svg.querySelector(".js-beads");

  // How far above the stack the top of the screen is, in SVG units. The stream starts there.
  const startY = () => {
    const pxPerUnit = stack.offsetHeight / 1120;
    const above = stack.getBoundingClientRect().top - section.getBoundingClientRect().top;
    return -above / pxPerUnit - 40;
  };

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

  // Stream falls from the top of the screen to the pool, speeding up like gravity.
  const FALL = 0.2;
  tl.fromTo(clip, { attr: { height: () => startY() - STREAM_TOP } },
    { attr: { height: POOL.y + 8 - STREAM_TOP }, duration: FALL, ease: "power2.in" }, 0);
  // Rounded leading drop at the front of the stream, removed when it lands.
  tl.fromTo(head, { attr: { cy: () => startY(), rx: 7, ry: 12 } },
    { attr: { cy: POOL.y }, duration: FALL, ease: "power2.in" }, 0);
  tl.to(head, { attr: { rx: 0, ry: 0 }, duration: 0.01 }, FALL);

  // Highlight slides down the stream the whole time, so it looks like it's flowing.
  tl.fromTo(hl, { attr: { "stroke-dashoffset": 0 } }, { attr: { "stroke-dashoffset": -2600 }, duration: 1, ease: "none" }, 0);

  // Small pool spreads where it lands.
  tl.fromTo(pool, { attr: { rx: 0, ry: 0 } }, { attr: { rx: 62, ry: 17 }, duration: 0.14, ease: "power2.out" }, FALL - 0.01);

  // Syrup coat spreads out from the pool over the top piece.
  tl.fromTo(coat, { attr: { rx: 0, ry: 0 } }, { attr: { rx: 560, ry: 290 }, duration: 0.4, ease: "power1.out" }, FALL + 0.02);

  // Drips run DOWN: each strip grows from its top edge to its end, slow at first then faster,
  // with a glossy bead travelling at its tip.
  const starts = [0.5, 0.44, 0.38, 0.32]; // left → right; the right one (nearest the pool) goes first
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
  return () => tl.kill();
});

// For the dev viewport page: report progress.
window.pourProgress = () => ScrollTrigger.getAll()[0]?.progress;

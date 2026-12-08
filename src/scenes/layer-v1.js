// OLD scene 1 look (first tray + whole pistachios), kept so we can switch back.
// Used only when LOOK = "v1" in layer.js.
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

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

const SPRITES = [1, 2, 3, 4, 5, 6].map((n) => `/img/pistachio/p${n}.webp`);
const COUNT = 14;

// The baklava's top surface inside the tray image, as an ellipse in % of the image box.
// Measured from the tray image; kept inside the pieces so nothing lands on the rim.
const SURFACE = { cx: 50.3, cy: 41, rx: 34, ry: 24 };

function buildLandingSpots(rand) {
  const spots = [];
  for (let i = 0; i < COUNT; i++) {
    // Sunflower spiral: spreads points evenly over the ellipse without clumps.
    const r = Math.sqrt((i + 0.5) / COUNT);
    const a = i * 2.39996 + rand() * 0.4;
    const x = SURFACE.cx + SURFACE.rx * r * Math.cos(a);
    const y = SURFACE.cy + SURFACE.ry * r * Math.sin(a);
    // Things further back look smaller (simple perspective).
    const depth = (y - (SURFACE.cy - SURFACE.ry)) / (2 * SURFACE.ry); // 0 back, 1 front
    spots.push({
      x, y, depth,
      sprite: SPRITES[i % SPRITES.length],
      size: (5 + rand() * 2.6) * (0.82 + depth * 0.3), // % of tray width
      rot: rand() * 360 - 180,                       // resting angle
      spin: (rand() > 0.5 ? 1 : -1) * (120 + rand() * 260), // extra turn during the fall
      drift: (rand() - 0.5) * 70,                    // sideways drift in px
      bounce: 4 + rand() * 6,                        // px hop on landing
    });
  }
  // Back ones first in the DOM, so front ones overlap them.
  return spots.sort((p, q) => p.y - q.y);
}

export function initLayerV1() {
  const section = document.querySelector(".layer");
  const tray = section.querySelector(".layer__tray");
  // Put the old tray image back (index.html loads the new one).
  const trayImg = tray.querySelector(".layer__tray-img");
  trayImg.srcset = "/img/tray-900.webp 900w, /img/tray-1600.webp 1600w";
  trayImg.src = "/img/tray-900.webp";
  tray.style.aspectRatio = "1600 / 1072";
  const layer = section.querySelector(".layer__pistachios");
  const rand = mulberry32(166);
  const spots = buildLandingSpots(rand);

  const narrowBoost = () => (tray.offsetWidth < 560 ? 1.3 : 1);

  const items = spots.map((s) => {
    const shadow = document.createElement("span");
    shadow.className = "pst-shadow";
    const img = document.createElement("img");
    img.className = "pst";
    img.src = s.sprite;
    img.alt = "";
    img.decoding = "async";
    layer.append(shadow, img);
    return { s, img, shadow };
  });

  // Resting (landed) state. This is also what reduced-motion users see.
  function placeAtRest() {
    const boost = narrowBoost();
    items.forEach(({ s, img, shadow }) => {
      const w = s.size * boost;
      img.style.left = shadow.style.left = `${s.x}%`;
      img.style.top = shadow.style.top = `${s.y}%`;
      img.style.width = `${w}%`;
      shadow.style.width = `${w * 1.25}%`;
      shadow.style.aspectRatio = "5 / 2";
      // The pistachio's bottom touches the landing spot; its shadow peeks out
      // below and to the right of it (the photo is lit from the upper left).
      gsap.set(img, { xPercent: -50, yPercent: -88, rotation: s.rot });
      gsap.set(shadow, { xPercent: -36, yPercent: -22 });
    });
  }
  placeAtRest();
  window.addEventListener("resize", placeAtRest);

  const mm = gsap.matchMedia();
  mm.add("(prefers-reduced-motion: no-preference)", () => {
    const tl = gsap.timeline({
      defaults: { overwrite: false },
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
    const fallDistance = (img) => {
      const trayTop = tray.getBoundingClientRect().top - section.getBoundingClientRect().top;
      return trayTop + img.offsetTop + img.offsetHeight * 1.5 + 40;
    };

    // Random order and start times, so they don't fall in a neat queue.
    const order = items.map((_, i) => i).sort(() => rand() - 0.5);
    order.forEach((idx, k) => {
      const { s, img, shadow } = items[idx];
      const start = 0.02 + (k / COUNT) * 0.6 + rand() * 0.05;
      const fall = 0.22 + rand() * 0.14; // different speeds
      const land = start + fall;

      // Fall: accelerate like gravity, spin down to the resting angle.
      tl.fromTo(img,
        { y: () => -fallDistance(img), rotation: s.rot + s.spin },
        { y: 0, rotation: s.rot, duration: fall, ease: "power2.in", immediateRender: true },
        start);
      // Sideways drift settles out before landing.
      tl.fromTo(img, { x: s.drift }, { x: 0, duration: fall, ease: "power1.out", immediateRender: true }, start);
      // Shadow grows and darkens as the pistachio gets close.
      tl.fromTo(shadow,
        { opacity: 0, scale: 0.2 },
        { opacity: 1, scale: 1, duration: fall * 0.55, ease: "power2.in", immediateRender: true },
        start + fall * 0.45);
      // Landing: a tiny squash and hop, then settle.
      tl.to(img, { scaleX: 1.1, scaleY: 0.88, duration: 0.018, ease: "power1.out", yoyo: true, repeat: 1 }, land);
      tl.to(img, { y: -s.bounce, duration: 0.03, ease: "power1.out" }, land + 0.01);
      tl.to(img, { y: 0, duration: 0.03, ease: "power1.in" }, land + 0.04);
    });

    // Hold the finished tray for the last part of the pin.
    tl.to({}, { duration: Math.max(0, 1 - tl.duration()) });

    return () => tl.kill();
  });
}

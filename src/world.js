// Sky, sea and sea bed
const hero = document.querySelector(".hero");
const skyCanvas = document.getElementById("sky-canvas");
const waveCanvas = document.getElementById("wave-canvas");
const deep = document.querySelector(".deep");
const deepCanvas = document.getElementById("deep-canvas");
const ship = document.querySelector(".ship-slot");
const still = matchMedia("(prefers-reduced-motion: reduce)");

const NIGHT = {
  sky: ["#04060f", "#070d1d", "#0a152d", "#0e2140", "#133152", "#1a4665", "#246076", "#3a7f88"],
  sea: ["#1d6478", "#164f68", "#103d58", "#0c2f48", "#092338", "#06192a", "#04111e", "#030b15"],
  foam: "#a5f1ea",
  crest: "#3b98a5",
  far: ["#2b7382", "#1f5d72", "#184d65"],
  glint: "#f5e7b0",
  orb: ["#f4e6b2", "#e2d096", "#cdb87c"],
  isle: ["#12344c", "#0d2840"],
  cloud: ["#2c5a72", "#1e4560"],
  sand: ["#54636a", "#3e4d57", "#2c3a46"],
  rock: ["#26394a", "#182836"],
  weed: ["#1f7a63", "#135243"],
  coral: ["#d6328f", "#8d1f66"],
  coral2: ["#ff9d3c", "#a85a1e"],
  ray: 0.55,
};

const DAY = {
  sky: ["#3d9be0", "#56ace6", "#73bdec", "#92cef1", "#b1def4", "#cfebf3", "#e8f3e6", "#faf0cf"],
  sea: ["#38acd0", "#2894c2", "#1e7bae", "#186496", "#124e7c", "#0d3b62", "#0a2b4a", "#071f37"],
  foam: "#ffffff",
  crest: "#8adcec",
  far: ["#7bcbe0", "#5cbad8", "#45acd0"],
  glint: "#ffffff",
  orb: ["#fff6b8", "#ffe66b", "#ffd23c"],
  isle: ["#5fa7a0", "#4a8f8d"],
  cloud: ["#ffffff", "#dcecf5"],
  sand: ["#c9b98a", "#a3976f", "#7b7659"],
  rock: ["#3d5c72", "#2a4458"],
  weed: ["#2fa07a", "#1d7058"],
  coral: ["#f2559f", "#a8326f"],
  coral2: ["#ffab4d", "#bd6e2a"],
  ray: 0.9,
};

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

let pal, px, W, H, surface, deepRows, seaRows, orb, chainX, hullX, bed;
let skyStill, seaStill, deepStill;
let stars = [], clouds = [], fish = [], bubbles = [], drops = [], springs = [];
let quiet = [];
let tick = 0;

// Smoother steps for the sea
function smooth(colours) {
  const out = [];
  colours.forEach((hex, i) => {
    out.push(hex);
    if (i === colours.length - 1) return;
    const a = rgb(hex);
    const b = rgb(colours[i + 1]);
    for (const t of [1 / 3, 2 / 3]) {
      out.push("#" + a.map((v, k) => Math.round(v + (b[k] - v) * t).toString(16).padStart(2, "0")).join(""));
    }
  });
  return out;
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function sheet(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  return c;
}

function seeded(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// Dithered colour ramp
function ramp(canvas, colours, level) {
  const { width, height } = canvas;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(width, height);
  const steps = colours.map(rgb);
  const last = steps.length - 1;
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i += 4) {
      const t = Math.min(last, Math.max(0, level(x, y) * last));
      const edge = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      const c = steps[Math.min(last, Math.floor(t) + (t % 1 > edge ? 1 : 0))];
      img.data[i] = c[0];
      img.data[i + 1] = c[1];
      img.data[i + 2] = c[2];
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return ctx;
}

function disc(ctx, cx, cy, r, colour) {
  ctx.fillStyle = colour;
  for (let y = -r; y <= r; y++) {
    const w = Math.round(Math.sqrt(r * r - y * y + r * 0.6));
    ctx.fillRect(cx - w, cy + y, w * 2 + 1, 1);
  }
}

// ── Sky ──
function buildSky() {
  skyStill = sheet(W, surface + 4);
  const horizon = surface - 13;
  const ctx = ramp(skyStill, pal.sky, (x, y) => {
    const glow = Math.max(0, 1 - Math.hypot(x - orb.x, (y - orb.y) * 1.1) / (orb.r * 3.4));
    return Math.pow(Math.max(0, y / horizon), 1.7) * 0.92 + glow * glow * 0.34;
  });

  disc(ctx, orb.x, orb.y, orb.r, pal.orb[1]);
  disc(ctx, orb.x - 1, orb.y - 1, orb.r - 2, pal.orb[0]);
  if (pal === NIGHT) {
    const spots = [[-0.4, -0.35, 0.2], [0.3, -0.1, 0.27], [-0.15, 0.4, 0.17], [0.45, 0.5, 0.12], [-0.6, 0.12, 0.1], [0.05, -0.62, 0.12]];
    for (const [x, y, r] of spots) {
      const s = Math.max(1, Math.round(r * orb.r));
      disc(ctx, Math.round(orb.x + x * orb.r), Math.round(orb.y + y * orb.r), s, pal.orb[2]);
      disc(ctx, Math.round(orb.x + x * orb.r) + 1, Math.round(orb.y + y * orb.r) + 1, s - 1, pal.orb[1]);
    }
  }

  isle(ctx, Math.round(W * 0.9), horizon, Math.round(W * 0.17), 17, 11);
  isle(ctx, Math.round(W * 0.52), horizon, Math.round(W * 0.1), 7, 5);
  isle(ctx, Math.round(W * 0.03), horizon, Math.round(W * 0.09), 10, 23);

  ctx.fillStyle = pal.far[0];
  ctx.fillRect(0, horizon, W, 3);
  ctx.fillStyle = pal.far[1];
  ctx.fillRect(0, horizon + 3, W, 5);
  ctx.fillStyle = pal.far[2];
  ctx.fillRect(0, horizon + 8, W, 20);
}

function isle(ctx, cx, base, half, height, seed) {
  const rnd = seeded(seed * 7919);
  const a = rnd() * 6;
  const b = rnd() * 6;
  for (let x = -half; x <= half; x++) {
    const fall = 1 - Math.pow(Math.abs(x) / half, 1.6);
    const bump = 0.62 + 0.24 * Math.sin(x / 9 + a) + 0.14 * Math.sin(x / 3.7 + b);
    const h = Math.round(height * fall * bump);
    if (h < 1) continue;
    ctx.fillStyle = pal.isle[0];
    ctx.fillRect(cx + x, base - h, 1, h);
    ctx.fillStyle = pal.isle[1];
    ctx.fillRect(cx + x, base - Math.floor(h * 0.6), 1, Math.floor(h * 0.6));
  }
}

function buildCloud() {
  const w = 24 + Math.floor(Math.random() * 34);
  const h = 9 + Math.floor(Math.random() * 6);
  const c = sheet(w, h);
  const ctx = c.getContext("2d");
  const lumps = Array.from({ length: 5 }, (_, i) => ({
    x: Math.round(w * (0.16 + i * 0.17)),
    r: Math.round(h * (0.3 + Math.random() * 0.34)),
  }));
  for (const tone of [0, 1]) {
    ctx.globalCompositeOperation = tone ? "source-atop" : "source-over";
    for (const l of lumps) disc(ctx, l.x, h - l.r + tone * 3, l.r, pal.cloud[tone]);
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.clearRect(0, h - 1, 5, 1);
  return c;
}

function behindCopy(s) {
  const top = hero.getBoundingClientRect().top;
  return [...document.querySelectorAll(".hero-copy > *, .site-header a, .site-header button")].some((el) => {
    const r = el.getBoundingClientRect();
    return s.x > r.left / px - 2 && s.x < r.right / px + 2 && s.y > (r.top - top) / px - 2 && s.y < (r.bottom - top) / px + 2;
  });
}

function populateSky() {
  stars = Array.from({ length: Math.round((W * surface) / 330) }, () => ({
    x: Math.floor(Math.random() * W),
    y: Math.floor(Math.pow(Math.random(), 1.4) * (surface - 22)),
    phase: Math.random() * 60,
    big: Math.random() < 0.05,
  })).filter((s) => Math.hypot(s.x - orb.x, s.y - orb.y) > orb.r + 4 && !behindCopy(s));
  const copy = document.querySelector(".hero-copy").getBoundingClientRect();
  const top = (copy.bottom - hero.getBoundingClientRect().top) / px + 4;
  clouds = Array.from({ length: Math.max(3, Math.round(W / 70)) }, (_, i) => {
    const near = Math.random();
    return {
      art: buildCloud(),
      x: (i + Math.random()) * 70 - 20,
      y: Math.round(top + near * Math.max(8, surface - 40 - top)),
      speed: 0.04 + near * 0.08,
    };
  });
}

function drawSky() {
  const ctx = skyCanvas.getContext("2d");
  ctx.drawImage(skyStill, 0, 0);
  if (pal === NIGHT) {
    for (const s of stars) {
      const glow = Math.sin((tick + s.phase * 4) / 14);
      ctx.fillStyle = glow > 0.55 ? "#f4f7ff" : glow > -0.4 ? "#8fa9c8" : "#3f5675";
      ctx.fillRect(s.x, s.y, 1, 1);
      if (s.big && glow > 0.2) {
        ctx.fillStyle = "#6f8bb0";
        ctx.fillRect(s.x - 1, s.y, 1, 1);
        ctx.fillRect(s.x + 1, s.y, 1, 1);
        ctx.fillRect(s.x, s.y - 1, 1, 1);
        ctx.fillRect(s.x, s.y + 1, 1, 1);
      }
    }
  }
  ctx.globalAlpha = pal === NIGHT ? 0.55 : 0.9;
  for (const c of clouds) {
    c.x -= c.speed;
    if (c.x < -c.art.width) c.x = W + Math.random() * 30;
    ctx.drawImage(c.art, Math.round(c.x), c.y);
  }
  ctx.globalAlpha = 1;

  // Light on the far water
  const rnd = seeded(1 + Math.floor(tick / 4) * 31);
  ctx.fillStyle = pal.glint;
  for (let y = surface - 13; y < surface; y++) {
    const spread = 3 + (y - surface + 13) * 1.2;
    for (let n = 0; n < 4; n++) {
      const w = 1 + Math.floor(rnd() * 5);
      ctx.fillRect(Math.round(orb.x + (rnd() - 0.5) * spread * 3), y, w, 1);
    }
  }
  ctx.fillStyle = pal.crest;
  for (let n = 0; n < W / 9; n++) {
    ctx.fillRect(Math.floor(rnd() * W), surface - 11 + Math.floor(rnd() * 10), 2 + Math.floor(rnd() * 4), 1);
  }
}

// ── Water ──
function depth(x, row) {
  const total = seaRows + deepRows;
  const shaft = Math.sin((x + row * 0.45) / 13) + Math.sin((x + row * 0.45) / 5.3 + 2);
  const light = Math.max(0, shaft - 0.7) * Math.max(0, 1 - row / 190) * 0.1 * pal.ray;
  return Math.pow(row / total, 0.62) - light;
}

function buildSea() {
  seaStill = sheet(W, seaRows + 8);
  const ctx = ramp(seaStill, smooth(pal.sea), (x, y) => depth(x, Math.max(0, y - 8)));
  drawChain(ctx, 0, seaRows + 8, -8, (y) => {
    const t = Math.min(1, Math.max(0, y - 8) / seaRows);
    return Math.round(chainX + (hullX - chainX) * Math.pow(1 - t, 1.6));
  });
}

function drawChain(ctx, from, to, offset, at = () => chainX) {
  if (chainX < 0) return;
  for (let y = from; y < to; y++) {
    const x = at(y);
    const link = (y + offset + 800) % 8;
    ctx.fillStyle = link < 5 ? "#8b98a1" : "#5a6872";
    if (link === 0 || link === 4) ctx.fillRect(x, y, 2, 1);
    else if (link < 4) {
      ctx.fillRect(x - 1, y, 1, 1);
      ctx.fillRect(x + 2, y, 1, 1);
    } else ctx.fillRect(x, y, 2, 1);
  }
}

function stepSprings() {
  for (let i = 0; i < springs.length; i++) {
    const s = springs[i];
    s.v += -0.05 * s.y - s.v * 0.06;
    s.y += s.v;
  }
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 1; i < springs.length; i++) {
      const pull = (springs[i].y - springs[i - 1].y) * 0.16;
      springs[i].v -= pull;
      springs[i - 1].v += pull;
    }
  }
}

function drawWaves() {
  const ctx = waveCanvas.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(seaStill, 0, surface - 8);
  stepSprings();
  for (let x = 0; x < W; x++) {
    const swell = Math.sin(x / 15 + tick / 11) * 1.6 + Math.sin(x / 6.3 - tick / 8) * 0.8;
    const y = Math.max(surface - 8, Math.round(surface + swell + springs[x].y));
    ctx.clearRect(x, 0, 1, y);
    const foam = Math.sin(x / 15 + tick / 11 + 1) + Math.sin(x / 4 + tick / 17) * 0.6 > -0.1;
    ctx.fillStyle = foam ? pal.foam : pal.crest;
    ctx.fillRect(x, y, 1, 1);
    ctx.fillStyle = pal.crest;
    ctx.fillRect(x, y + 1, 1, foam ? 2 : 1);
  }
  ctx.fillStyle = pal.crest;
  const rnd = seeded(77 + Math.floor(tick / 6));
  for (let n = 0; n < W / 14; n++) {
    ctx.fillRect(Math.floor(rnd() * W), surface + 6 + Math.floor(rnd() * 12), 2 + Math.floor(rnd() * 5), 1);
  }
  ctx.fillStyle = pal.foam;
  drops = drops.filter((d) => {
    d.vy += 0.35;
    d.x += d.vx;
    d.y += d.vy;
    ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, 1);
    return d.y < surface + 2;
  });
}

function splash(event) {
  const box = waveCanvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - box.left) / px);
  const y = Math.floor((event.clientY - box.top) / px);
  if (Math.abs(y - surface) > 22 || event.target.closest("a, button, input, .tool")) return;
  for (let i = -3; i <= 3; i++) if (springs[x + i]) springs[x + i].v += 3.4 - Math.abs(i) * 0.6;
  for (let i = 0; i < 16; i++) {
    drops.push({ x, y: surface - 2, vx: (Math.random() - 0.5) * 2.4, vy: -1.5 - Math.random() * 3 });
  }
}

// ── Sea bed ──
function buildDeep() {
  deepStill = sheet(W, deepRows);
  const ctx = ramp(deepStill, smooth(pal.sea), (x, y) => depth(x, y + seaRows));
  bed = Array.from({ length: W }, (_, x) =>
    Math.round(deepRows - 17 - Math.sin(x / 31) * 3 - Math.sin(x / 11 + 1) * 1.4)
  );

  // Rocks behind the sand
  const rnd = seeded(4242);
  for (const [at, size] of [[0.02, 21], [0.1, 13], [0.93, 25], [0.84, 14], [0.99, 17]]) {
    const cx = Math.round(at * W);
    disc(ctx, cx, bed[Math.min(W - 1, cx)] + 5, size, pal.rock[1]);
    disc(ctx, cx - 2, bed[Math.min(W - 1, cx)] + 8, size - 2, pal.rock[0]);
  }
  if (W > 200) {
    coral(ctx, Math.round(W * 0.16), 17, pal.coral, 3);
    coral(ctx, Math.round(W * 0.79), 21, pal.coral, 9);
    coral(ctx, Math.round(W * 0.88), 14, pal.coral2, 14);
    coral(ctx, Math.round(W * 0.24), 11, pal.coral2, 6);
  } else {
    coral(ctx, Math.round(W * 0.12), 13, pal.coral, 3);
  }

  for (let x = 0; x < W; x++) {
    ctx.fillStyle = pal.sand[0];
    ctx.fillRect(x, bed[x], 1, 2);
    ctx.fillStyle = pal.sand[1];
    ctx.fillRect(x, bed[x] + 2, 1, 7);
    ctx.fillStyle = pal.sand[2];
    ctx.fillRect(x, bed[x] + 9, 1, 40);
    if (rnd() < 0.3) {
      ctx.fillStyle = pal.sand[0];
      ctx.fillRect(x, bed[x] + 3 + Math.floor(rnd() * 5), 2, 1);
    }
    if (rnd() < 0.35) {
      ctx.fillStyle = pal.sand[1];
      ctx.fillRect(x, bed[x] + 9 + Math.floor(rnd() * 3), 2, 1);
    }
  }
  chest(ctx, Math.round(W * (W > 200 ? 0.7 : 0.72)));
  if (chainX >= 0) {
    const y = bed[chainX] - 33;
    drawChain(ctx, 0, y, seaRows);
    anchor(ctx, chainX, y);
  }
}

function coral(ctx, x, size, tones, seed) {
  const rnd = seeded(seed * 991);
  const grow = (cx, cy, len, dx) => {
    for (let i = 0; i < len; i++) {
      cy -= 1;
      if (rnd() < 0.3) cx += dx;
      ctx.fillStyle = tones[1];
      ctx.fillRect(cx + 1, cy, 2, 1);
      ctx.fillStyle = tones[0];
      ctx.fillRect(cx, cy, 2, 1);
      if (len > 5 && i > 1 && rnd() < 0.24) grow(cx, cy, Math.floor(len * 0.55), rnd() < 0.5 ? -1 : 1);
    }
  };
  const base = bed[Math.min(W - 1, x)] + 3;
  grow(x, base, size, 1);
  grow(x - 2, base, Math.floor(size * 0.7), -1);
  grow(x + 3, base, Math.floor(size * 0.6), 1);
}

function chest(ctx, x) {
  const y = bed[x] - 17;
  const box = (c, a, b, w, h) => {
    ctx.fillStyle = c;
    ctx.fillRect(x + a, y + b, w, h);
  };
  box("#140b06", 0, 8, 30, 13);
  box("#7a4524", 1, 9, 28, 11);
  box("#5a3018", 1, 13, 28, 1);
  box("#5a3018", 1, 17, 28, 1);
  box("#140b06", 1, -2, 28, 6);
  box("#140b06", 3, -4, 24, 2);
  box("#8f5530", 3, -3, 24, 2);
  box("#6b3b1f", 2, -1, 26, 4);
  box("#24120a", 1, 4, 28, 4);
  for (let i = 0; i < 25; i++) {
    const h = 2 + Math.round(Math.abs(Math.sin(i * 1.7)) * 2);
    box(i % 3 ? "#ffd200" : "#fff0a0", 2 + i, 8 - h, 1, h);
  }
  box("#ff4fa3", 8, 4, 2, 2);
  box("#24e3ef", 19, 4, 2, 2);
  for (const a of [4, 24]) {
    box("#d9a520", a, 9, 2, 11);
    box("#d9a520", a, -2, 2, 5);
  }
  box("#d9a520", 13, 9, 4, 5);
  box("#140b06", 14, 11, 2, 2);
  box("#ffd200", 33, 19, 2, 1);
  box("#ffd200", -5, 20, 2, 1);
  box("#fff0a0", 37, 21, 2, 1);
}

function anchor(ctx, x, y) {
  const dark = "#5a6872";
  const lit = "#a9b6bd";
  const bar = (a, b, w, h) => {
    ctx.fillStyle = dark;
    ctx.fillRect(x + a, y + b, w, h);
    ctx.fillStyle = lit;
    ctx.fillRect(x + a, y + b, Math.max(1, w - 1), Math.max(1, h - 1));
  };
  bar(-2, 0, 6, 1);
  bar(-3, 1, 2, 4);
  bar(3, 1, 2, 4);
  bar(-2, 5, 6, 2);
  bar(-1, 7, 4, 22);
  bar(-8, 9, 18, 3);
  for (let i = 0; i <= 12; i++) {
    const dip = Math.round(Math.sqrt(144 - i * i) * 0.75);
    bar(1 - i - 1, 20 + dip - 2, 3, 3);
    bar(1 + i - 1, 20 + dip - 2, 3, 3);
  }
  bar(-14, 17, 4, 4);
  bar(12, 17, 4, 4);
}

const FISH = [
  "....ooo....",
  "o..oaabao..",
  "ooaaaabawo.",
  "oaaaaabaako",
  "ooaaaabaao.",
  "o..oaabao..",
  "....ooo....",
];

function drawFish(ctx, f) {
  const tail = Math.floor(tick / 4 + f.x) % 2;
  FISH.forEach((row, j) => {
    for (let i = 0; i < 11; i++) {
      const c = row[i];
      if (c === "." || (tail && i === 0 && j % 2)) continue;
      ctx.fillStyle = { o: f.tones[2], a: f.tones[0], b: f.tones[1], w: "#fff", k: f.tones[2] }[c];
      ctx.fillRect(Math.round(f.x) + (f.dir > 0 ? i : 10 - i), f.y + j, 1, 1);
    }
  });
}

// Keep sea life off the text
function findQuiet() {
  const box = deepCanvas.getBoundingClientRect();
  quiet = [...deep.querySelectorAll("h2, .dive-copy p, .dive-intro, .prose > *, .site-footer a, .site-credit")].map((el) => {
    const r = el.getBoundingClientRect();
    return {
      l: (r.left - box.left) / px - 4,
      r: (r.right - box.left) / px + 4,
      t: (r.top - box.top) / px - 5,
      b: (r.bottom - box.top) / px + 5,
    };
  });
}

function populateDeep() {
  findQuiet();
  const lanes = [];
  for (let y = 12; y < deepRows - 60; y++) {
    if (!quiet.some((q) => y + 7 > q.t && y < q.b)) lanes.push(y);
  }
  const tones = [
    ["#ffd200", "#ff8a1f", "#4a2a08"],
    ["#ff5fb0", "#ffd0e6", "#4d1236"],
    ["#4fe0e8", "#e9ffff", "#0c3b48"],
  ];
  fish = Array.from({ length: Math.round(deepRows / 48) }, (_, i) => ({
    x: Math.random() * W,
    y: lanes[Math.floor(((i + Math.random()) / Math.round(deepRows / 48)) * lanes.length)] || 12,
    dir: Math.random() < 0.5 ? -1 : 1,
    speed: 0.25 + Math.random() * 0.4,
    tones: pick(tones),
  }));
  bubbles = Array.from({ length: Math.round(deepRows / 14) }, () => ({
    x: Math.floor(Math.random() * W),
    y: Math.random() * deepRows,
    r: Math.random() < 0.3 ? 3 : 1,
    phase: Math.random() * 9,
  }));
}

function drawDeep(view) {
  const ctx = deepCanvas.getContext("2d");
  const top = Math.max(0, view.top - 2);
  const rows = Math.min(deepRows - top, view.rows + 4);
  if (rows <= 0) return;
  ctx.drawImage(deepStill, 0, top, W, rows, 0, top, W, rows);

  for (const b of bubbles) {
    b.y -= b.r > 1 ? 0.8 : 0.5;
    if (b.y < 0) b.y = deepRows - 20;
    if (b.y < top || b.y > top + rows) continue;
    const x = Math.round(b.x + Math.sin(b.y / 9 + b.phase) * 2);
    const y = Math.round(b.y);
    if (quiet.some((q) => x > q.l && x < q.r && y > q.t && y < q.b)) continue;
    ctx.fillStyle = pal.crest;
    if (b.r === 1) ctx.fillRect(x, y, 1, 1);
    else {
      ctx.fillRect(x + 1, y, 2, 1);
      ctx.fillRect(x + 1, y + 3, 2, 1);
      ctx.fillRect(x, y + 1, 1, 2);
      ctx.fillRect(x + 3, y + 1, 1, 2);
      ctx.fillStyle = pal.foam;
      ctx.fillRect(x + 1, y + 1, 1, 1);
    }
  }
  for (const f of fish) {
    f.x += f.speed * f.dir;
    if (f.x < -14) f.x = W + 2;
    if (f.x > W + 3) f.x = -12;
    if (f.y > top - 8 && f.y < top + rows) drawFish(ctx, f);
  }

  if (top + rows < deepRows - 90) return;
  const spots = W > 200 ? [0.105, 0.125, 0.19, 0.27, 0.83, 0.87, 0.95, 0.975] : [0.04, 0.2, 0.95];
  spots.forEach((at, n) => {
    const x = Math.round(at * W);
    const tall = 26 + ((n * 13) % 27);
    for (let i = 0; i < tall; i++) {
      const sway = Math.round(Math.sin(i / 7 + tick / 16 + n) * (i / tall) * 3);
      const y = bed[Math.min(W - 1, x)] + 2 - i;
      ctx.fillStyle = pal.weed[1];
      ctx.fillRect(x + sway + 1, y, 1, 1);
      ctx.fillStyle = pal.weed[0];
      ctx.fillRect(x + sway, y, 1, 1);
      if (i % 5 === 2) ctx.fillRect(x + sway + ((i % 2) ? 1 : -2), y, 2, 1);
    }
  });
}

// ── Layout and loop ──
function build() {
  pal = document.body.classList.contains("light") ? DAY : NIGHT;
  px = innerWidth < 700 ? 3 : 4;
  const heroBox = hero.getBoundingClientRect();
  const shipBox = ship.getBoundingClientRect();
  W = Math.ceil(heroBox.width / px);
  H = Math.ceil(heroBox.height / px);
  surface = Math.round((shipBox.bottom - heroBox.top - shipBox.height * 0.1) / px);
  seaRows = H - surface;
  deepRows = Math.ceil(deep.offsetHeight / px);
  const wide = innerWidth >= 1000;
  orb = {
    x: Math.round((shipBox.left + shipBox.width * (wide ? 0.72 : 0.68)) / px),
    y: Math.round(surface - (shipBox.height / px) * 0.6),
    r: Math.round((shipBox.width / px) * 0.23),
  };
  const gutter = document.querySelector(".hero-inner").getBoundingClientRect().left;
  const right = shipBox.left > innerWidth / 2;
  chainX = gutter > 56 ? Math.round((right ? innerWidth - gutter + 26 : gutter - 30) / px) : -1;
  hullX = Math.round((shipBox.left + shipBox.width * (right ? 0.86 : 0.24)) / px);

  for (const [canvas, rows] of [[skyCanvas, H], [waveCanvas, H], [deepCanvas, deepRows]]) {
    canvas.width = W;
    canvas.height = rows;
    canvas.style.width = `${W * px}px`;
    canvas.style.height = `${rows * px}px`;
  }
  springs = Array.from({ length: W }, () => ({ y: 0, v: 0 }));
  buildSky();
  buildSea();
  buildDeep();
  populateSky();
  populateDeep();
  paint();
}

function paint() {
  const heroBox = hero.getBoundingClientRect();
  if (heroBox.bottom > 0) {
    drawSky();
    drawWaves();
  }
  const deepTop = deep.getBoundingClientRect().top;
  if (deepTop < innerHeight) {
    drawDeep({ top: Math.floor(Math.max(0, -deepTop) / px), rows: Math.ceil(innerHeight / px) });
  }
}

let last = 0;
function loop(now) {
  if (now - last > 66 && !still.matches) {
    last = now;
    tick += 1;
    paint();
  }
  requestAnimationFrame(loop);
}

let timer = 0;
let size = "";
function rebuild() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const next = `${innerWidth}:${hero.offsetHeight}:${deep.offsetHeight}`;
    if (next !== size) {
      size = next;
      build();
    }
  }, 120);
}

new ResizeObserver(rebuild).observe(hero);
new ResizeObserver(rebuild).observe(deep);
new MutationObserver(build).observe(document.body, { attributeFilter: ["class"] });
addEventListener("scroll", () => still.matches && paint(), { passive: true });
hero.addEventListener("pointerdown", splash);
build();
requestAnimationFrame(loop);

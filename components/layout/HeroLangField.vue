<template>
  <div aria-hidden="true" class="pointer-events-none absolute inset-0">
    <canvas ref="canvas" class="size-full text-foreground" />
    <!-- Only here so the canvas can read the theme's accent colour -->
    <span ref="accent" class="hidden text-primary" />
  </div>
</template>

<script setup lang="ts">
// Background of the home hero: a faint grid of ASCII marks in which the names of the
// supported languages light up around the cursor and fade out behind it. With no mouse
// (phones) or once the mouse leaves, a slow "ghost" cursor wanders instead.
// Client only and outside the layout flow, so it never delays or moves the hero text.

const props = withDefaults(defineProps<{
  words?: string[];
}>(), {
  words: () => ['C++', 'C#', 'Python', 'Go', 'Lua', 'Rust', 'D', 'JavaScript', 'TypeScript'],
});

const canvas = ref<HTMLCanvasElement>();
const accent = ref<HTMLSpanElement>();

const CELL_W = 9;
const CELL_H = 16;
const FONT = '600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const RAMP = ' ..::-=+*';          // background marks, faintest first
const RADIUS = 150;                // px around the cursor in which words appear
const DECAY = 0.93;                // per frame, how fast the trail fades
const IDLE_MS = 2500;              // no mouse for this long: the ghost cursor takes over

let cols = 0;
let rows = 0;
let dpr = 1;
let energy = new Float32Array(0);  // 0..1 per cell, how lit the cell is
let text: string[] = [];           // the language char each cell reveals
let seed = new Float32Array(0);    // fixed per-cell noise for the background
let fg = '#888';
let hi = '#888';
let raf = 0;
let running = false;
let visible = false;
let reduced = false;
let pointer: { x: number; y: number } | null = null;
let lastMove = -Infinity;

const cleanups: (() => void)[] = [];

function readColors() {
  if (canvas.value) fg = getComputedStyle(canvas.value).color;
  if (accent.value) hi = getComputedStyle(accent.value).color;
}

function layout() {
  const el = canvas.value;
  if (!el) return;
  const { width, height } = el.getBoundingClientRect();
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  el.width = Math.round(width * dpr);
  el.height = Math.round(height * dpr);
  cols = Math.ceil(width / CELL_W);
  rows = Math.ceil(height / CELL_H);

  energy = new Float32Array(cols * rows);
  seed = new Float32Array(cols * rows);
  text = new Array(cols * rows);

  // Each row repeats the word list, shifted so the columns do not line up
  const line = props.words.join('  ') + '  ';
  for (let r = 0; r < rows; r++) {
    const shift = (r * 7) % line.length;
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      text[i] = line[(c + shift) % line.length];
      seed[i] = fract(Math.sin(c * 12.9898 + r * 78.233) * 43758.5453);
    }
  }
  draw(performance.now());
}

function fract(v: number) {
  return v - Math.floor(v);
}

// Where the effect is centred this frame: the mouse, or the wandering ghost
function focus(t: number, w: number, h: number) {
  if (pointer && t - lastMove < IDLE_MS) return pointer;
  const s = t / 1000;
  return {
    x: w * (0.5 + 0.38 * Math.sin(s * 0.23)),
    y: h * (0.5 + 0.32 * Math.sin(s * 0.37 + 1.3)),
  };
}

function draw(t: number) {
  const el = canvas.value;
  if (!el) return;
  const ctx = el.getContext('2d');
  if (!ctx) return;
  const w = el.width / dpr;
  const h = el.height / dpr;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.font = FONT;
  ctx.textBaseline = 'top';

  const f = reduced ? null : focus(t, w, h);
  const s = t / 1000;
  // Ellipse over the hero text: everything inside is dimmed so the text stays readable
  const cx = w / 2;
  const cy = h / 2;
  const rx = Math.min(w / 2, 420);
  const ry = h * 0.42;

  for (let r = 0; r < rows; r++) {
    const y = r * CELL_H;
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const x = c * CELL_W;

      if (f) {
        const d = Math.hypot(x + CELL_W / 2 - f.x, y + CELL_H / 2 - f.y);
        const hit = d < RADIUS ? (1 - d / RADIUS) ** 1.5 : 0;
        energy[i] = Math.max(energy[i] * DECAY, hit);
      }
      const e = energy[i];
      const q = ((x + CELL_W / 2 - cx) / rx) ** 2 + ((y + CELL_H / 2 - cy) / ry) ** 2;
      const calm = q >= 1 ? 1 : 0.25 + 0.75 * q * q;

      if (e > 0.08 && text[i] !== ' ') {
        // A language char, coloured with the accent near the centre
        ctx.globalAlpha = (0.15 + 0.75 * e) * calm;
        ctx.fillStyle = e > 0.55 ? hi : fg;
        ctx.fillText(text[i], x, y);
        continue;
      }

      // Background mark: noise plus a slow diagonal wave, kept very faint
      const wave = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(c * 0.08 + r * 0.12 - s * 0.6);
      const v = seed[i] * 0.65 + wave * 0.35;
      const ch = RAMP[Math.min(RAMP.length - 1, Math.floor(v * RAMP.length))];
      if (ch === ' ') continue;
      ctx.globalAlpha = (0.1 + 0.18 * v + 0.3 * e) * calm;
      ctx.fillStyle = fg;
      ctx.fillText(ch, x, y);
    }
  }
  ctx.globalAlpha = 1;
}

let lastFrame = 0;
function loop(t: number) {
  raf = requestAnimationFrame(loop);
  if (t - lastFrame < 1000 / 30) return; // 30 fps is plenty for this
  lastFrame = t;
  draw(t);
}

function updateRunning() {
  const should = visible && !reduced && document.visibilityState === 'visible';
  if (should === running) return;
  running = should;
  if (running) raf = requestAnimationFrame(loop);
  else cancelAnimationFrame(raf);
}

function on<T extends EventTarget>(el: T, type: string, fn: EventListener, opts?: AddEventListenerOptions) {
  el.addEventListener(type, fn, opts);
  cleanups.push(() => el.removeEventListener(type, fn, opts));
}

onMounted(() => {
  const el = canvas.value!;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  reduced = motion.matches;
  on(motion, 'change', () => { reduced = motion.matches; updateRunning(); draw(performance.now()); });

  readColors();
  layout();

  const resize = new ResizeObserver(layout);
  resize.observe(el);
  cleanups.push(() => resize.disconnect());

  // Light/dark is a class on <html>, the theme colour a theme-* class on <body>. The saved
  // colour is applied in app.vue's onMounted, which runs after this one, so the first
  // read above may still see the default colour: following <body> catches that too
  const theme = new MutationObserver(() => { readColors(); draw(performance.now()); });
  for (const node of [document.documentElement, document.body])
    theme.observe(node, { attributes: true, attributeFilter: ['class', 'style'] });
  cleanups.push(() => theme.disconnect());

  const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; updateRunning(); });
  seen.observe(el);
  cleanups.push(() => seen.disconnect());
  on(document, 'visibilitychange', updateRunning);

  // The canvas lets clicks through to the hero, so the mouse is followed on the window
  on(window, 'pointermove', (ev) => {
    const e = ev as PointerEvent;
    if (e.pointerType !== 'mouse' || !visible) return; // touch keeps the ghost cursor
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) {
      lastMove = -Infinity; // left the hero: hand over to the ghost
      return;
    }
    pointer = { x, y };
    lastMove = performance.now();
  }, { passive: true });
});

onBeforeUnmount(() => {
  cancelAnimationFrame(raf);
  cleanups.forEach(fn => fn());
});
</script>

'use client';

import { useEffect, useRef } from 'react';

// Latar pastel yang bergelombang pelan. Digambar di kanvas mungil lalu diregangkan selayar,
// jadi halus tanpa filter blur dan ringan untuk HP (36 x 64 titik, sekitar 15 kali per detik).
const W = 36;
const H = 64;
const FRAME_MS = 66;
const COLORS = [ // [merah, hijau, biru, posisi x, posisi y]
  [196, 216, 255, 0.05, 0.05], // biru
  [250, 208, 232, 1.00, 0.12], // merah muda
  [199, 240, 224, 0.05, 0.92], // mint
  [218, 207, 255, 1.00, 0.95], // ungu muda
  [255, 238, 226, 0.52, 0.48]  // persik
];

// Arah, kecepatan, dan titik awal diacak tiap aplikasi dibuka.
const random = (min, max) => min + Math.random() * (max - min);
const wave = (min, max) => ({ speed: random(min, max) * (Math.random() < 0.5 ? -1 : 1), phase: random(0, 6.28) });

function makeScene() {
  return {
    blobs: COLORS.map(([r, g, b, x, y]) => ({ r, g, b, x, y, dx: wave(0.07, 0.16), dy: wave(0.07, 0.16) })),
    rows: [wave(0.18, 0.3), wave(0.1, 0.2)], // gelombang yang menggeser ke samping
    cols: [wave(0.16, 0.28), wave(0.1, 0.2)] // gelombang yang menggeser ke atas-bawah
  };
}

const sway = (w, t, at = 0) => Math.sin(at + t * w.speed + w.phase);

function paint(ctx, image, scene, t) {
  const centers = scene.blobs.map((b) => ({ ...b, cx: b.x + 0.28 * sway(b.dx, t), cy: b.y + 0.2 * sway(b.dy, t) }));
  const shiftX = Array.from({ length: H }, (_, j) => 0.16 * sway(scene.rows[0], t, (j / H) * 5) + 0.07 * sway(scene.rows[1], t, (j / H) * 11));
  const shiftY = Array.from({ length: W }, (_, i) => 0.12 * sway(scene.cols[0], t, (i / W) * 4) + 0.06 * sway(scene.cols[1], t, (i / W) * 9));
  const px = image.data;
  let at = 0;
  for (let j = 0; j < H; j += 1) {
    for (let i = 0; i < W; i += 1) {
      const x = i / (W - 1) + shiftX[j];
      const y = j / (H - 1) + shiftY[i];
      let r = 0;
      let g = 0;
      let b = 0;
      let sum = 0;
      for (const c of centers) {
        const d = (x - c.cx) ** 2 + (y - c.cy) ** 2 + 0.05;
        const weight = 1 / (d * d);
        r += c.r * weight;
        g += c.g * weight;
        b += c.b * weight;
        sum += weight;
      }
      px[at] = r / sum;
      px[at + 1] = g / sum;
      px[at + 2] = b / sum;
      px[at + 3] = 255;
      at += 4;
    }
  }
  ctx.putImageData(image, 0, 0);
}

export default function WaveBackground() {
  const ref = useRef(null);

  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const image = ctx.createImageData(W, H);
    const scene = makeScene();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer;
    const draw = () => paint(ctx, image, scene, performance.now() / 1000);
    const loop = () => {
      if (!document.hidden) draw();
      if (!still.matches) timer = setTimeout(loop, FRAME_MS);
    };
    const restart = () => { clearTimeout(timer); loop(); };
    draw();
    restart();
    still.addEventListener('change', restart);
    return () => {
      clearTimeout(timer);
      still.removeEventListener('change', restart);
    };
  }, []);

  return <canvas ref={ref} className="wave-bg" width={W} height={H} aria-hidden="true" />;
}

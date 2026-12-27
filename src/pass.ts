import type { Chapter } from './chapters';
import type { Rect } from './world';

type Context = CanvasRenderingContext2D;
const circle = Math.PI * 2;
const fraction = (n: number) => n - Math.floor(n);
const noise = (seed: number) => fraction(Math.sin(13.76 * seed + 3.8) * 958.73);

function shape(c: Context, color: string, ...points: number[]) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fill();
}

function pine(c: Context, x: number, y: number, size: number, ink: string, seed: number) {
  const bend = (noise(seed) - 0.5) * size;
  c.save();
  c.translate(x, y);
  c.strokeStyle = ink;
  c.lineWidth = Math.max(1, size * 0.05);
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(bend * 0.3, -size * 0.8, bend, -size);
  c.stroke();
  c.fillStyle = ink;
  for (let i = 0; i < 6; i++) {
    const direction = i % 2 ? 1 : -1;
    const h = -size * (0.45 + i * 0.12),
      width = size * (0.38 - i * 0.03),
      end = bend * (i * 0.12 + 0.35);
    c.beginPath();
    c.moveTo(bend * 0.44, h + size * 0.12);
    c.lineTo(end + width * direction, h);
    c.stroke();
    for (let j = 0; j < 4; j++) {
      c.beginPath();
      c.ellipse(
        end + width * direction * (0.5 + j * 0.2),
        h - j * size * 0.012,
        width * 0.55,
        size * (0.03 + 0.05 * noise(j + i)),
        0,
        0,
        circle,
      );
      c.fill();
    }
  }
  c.restore();
}

function roof(c: Context, x: number, y: number, half: number, height: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x - half, y - 8);
  c.quadraticCurveTo(x - half * 0.52, y, x, y - height);
  c.quadraticCurveTo(x + half * 0.52, y, x + half, y - 8);
  c.quadraticCurveTo(x + half * 0.8, y + 10, x, y + 6);
  c.quadraticCurveTo(x - half * 0.8, y + 10, x - half, y - 8);
  c.fill();
  c.strokeStyle = '#d4bf8355';
  c.lineWidth = 1;
  c.stroke();
}

function monastery(c: Context, x: number, y: number) {
  c.save();
  c.translate(x, y);
  const ink = '#1d4444';
  shape(c, ink, -116, 11, -73, -4, 88, 0, 112, 18, 110, 42, 88, 23, 74, 380, -104, 380, -90, 62);
  for (const [base, stories, size] of [
    [-54, 2, 0.58],
    [54, 2, 0.65],
    [0, 3, 1],
  ]) {
    c.save();
    c.translate(base, 3);
    c.scale(size, size);
    for (let k = 0; k < stories; k++) {
      const w = 36 - k * 6,
        h = -k * 26;
      c.fillStyle = ink;
      c.fillRect(-w, h - 24, w * 2, 25);
      for (let i = 0; i < 5; i++) {
        c.fillStyle = i % 3 ? '#b39769' : '#577466';
        c.fillRect((i - 2) * w * 0.34 - 2, h - 15, 4, 8);
      }
      roof(c, 0, h - 24, w * 1.75, k === stories - 1 ? 24 : 16, '#113538');
    }
    c.fillStyle = ink;
    c.fillRect(-1, -stories * 26 - 32, 2, 24);
    c.restore();
  }
  pine(c, -86, 3, 42, ink, 4);
  pine(c, 80, 4, 66, ink, 1);
  // A hanging path gives the isolated monastery a route back to the pass.
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.strokeStyle = ink;
    c.lineWidth = 2;
    for (let k = 0; k < 2; k++) {
      c.beginPath();
      c.moveTo(95, -9 + k * 12);
      c.quadraticCurveTo(188, 34 + k * 12, 313, 21 + k * 12);
      c.stroke();
    }
    c.lineWidth = 1;
    for (let j = 0; j < 17; j++) {
      const t = j / 16,
        x = 95 * (1 - t) ** 2 + 376 * t * (1 - t) + 313 * t * t,
        y = -9 * (1 - t) ** 2 + 68 * t * (1 - t) + 21 * t * t;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x, y + 12);
      c.stroke();
    }
    shape(c, ink, 266, 265, 272, 42, 289, 27, 296, 18, 333, 17, 347, 29, 345, 56, 369, 78, 386, 250);
    pine(c, 323, 21, 42, ink, 12);
    c.restore();
  }
  c.restore();
}

// The ridges are deterministic ink plates. Build them once so the broken
// edges, cliffs and pines add no per-frame path work while the camera moves.
const plates = new Map<number, HTMLCanvasElement>();
function ridgePlate(layer: number, scroll: number, worldWidth: number) {
  const cached = plates.get(layer);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(1280 + (worldWidth - 1280) * scroll);
  canvas.height = 600;
  const c = canvas.getContext('2d')!;
  const ink = ['#46716f', '#2b5954', '#183d3c'][layer];
  const density = [119, 207, 317][layer];
  for (let i = -1; i < canvas.width / density + 1; i++) {
    const seed = i + layer * 18,
      x = i * density + noise(seed) * 73;
    const y = 66 + 84 * layer + noise(seed + 19) * 127 + (layer === 0 && x > 860 && x < 1050 ? 112 : 0);
    const span = 55 + noise(seed + 24) * 89;
    c.save();
    c.translate(x, y);
    c.fillStyle = ink;
    c.beginPath();
    c.moveTo(-span * 2, 600);
    for (const side of [-1, 1]) {
      for (let j = 0; j <= 22; j++) {
        const f = side === 1 ? j / 22 : 1 - j / 22;
        const offset =
          span * (0.12 + f * (0.9 + layer * 0.3) + noise(seed + j + side) * 0.15 + Math.max(0, f - 0.5) * 2);
        c.lineTo(side * offset, f * 322 + noise(seed * 31 + j + side) * 11);
      }
    }
    c.lineTo(span * 2, 600);
    c.closePath();
    c.fill();
    c.clip();
    for (let k = 0; k < 48; k++) {
      const left = (noise(k + seed * 11) - 0.46) * span * 2,
        top = noise(42 * seed + k) * 200;
      const shade = left > 0 ? '#ccdfbc1f' : '#04282c20';
      shape(
        c,
        shade,
        left,
        top,
        left + noise(k * 7) * 15,
        top - 21,
        left - 3,
        top + 61,
        left + 6,
        top + 108,
        left - 15,
        top + 149,
      );
    }
    c.restore();
    for (let j = 0; j < 6; j++) {
      const dx = (noise(22 * j + seed) - 0.5) * span * 0.8;
      pine(c, x + dx, y + 13 + Math.abs(dx) * 0.45, 10 + noise(seed + j) * 35, ink, seed + j);
    }
  }
  if (layer === 1) {
    monastery(c, 710, 252);
    monastery(c, 1700, 227);
  }
  const haze = c.createLinearGradient(0, 120 + layer * 102, 0, 351 + layer * 88);
  haze.addColorStop(0, '#dae6cb00');
  haze.addColorStop(1, layer === 2 ? '#7da79d99' : '#deead1d6');
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = haze;
  c.fillRect(0, 0, canvas.width, 600);
  if (layer < 2) {
    const fade = c.createLinearGradient(0, 220 + layer * 102, 0, 355 + layer * 91);
    fade.addColorStop(0, '#0000');
    fade.addColorStop(1, '#000');
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = fade;
    c.fillRect(0, 0, canvas.width, 600);
  }
  plates.set(layer, canvas);
  return canvas;
}

function spray(c: Context, x: number, y: number, rotation: number, length: number, ink: string) {
  c.save();
  c.translate(x, y);
  c.rotate(rotation);
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(length * 0.7, -26, length, 11);
  c.stroke();
  c.fillStyle = ink;
  c.beginPath();
  for (let j = 1; j < 9; j++) {
    const f = j / 9,
      px = f * length,
      py = -52 * f * (1 - f) + 11 * f * f;
    const sign = j % 2 ? 1 : -1,
      span = 13 + noise(j + length) * 39;
    c.moveTo(px, py);
    c.quadraticCurveTo(px + span * 0.6, py + sign * 19, px + span, py + sign * 31 + 14 * f);
    c.quadraticCurveTo(px + span * 0.46, py + sign * 10, px, py);
  }
  c.fill();
  c.restore();
}

export function drawPassBackground(c: Context, chapter: Chapter, camera: number, time: number) {
  c.save();
  const sky = c.createLinearGradient(0, 0, 0, 600);
  sky.addColorStop(0, '#2c5459');
  sky.addColorStop(0.4, '#c0cdb0');
  sky.addColorStop(1, '#557e71');
  c.fillStyle = sky;
  c.fillRect(0, 0, 1280, 600);
  const sun = 957 - camera * 0.043;
  const halo = c.createRadialGradient(sun, 126, 29, sun, 126, 292);
  halo.addColorStop(0, '#ffe7a5b0');
  halo.addColorStop(1, '#fce4af00');
  c.fillStyle = halo;
  c.fillRect(sun - 300, 0, 600, 430);
  c.fillStyle = '#ffe8b6';
  c.beginPath();
  c.arc(sun, 126, 53, 0, circle);
  c.fill();
  for (const [layer, scroll] of [0.073, 0.274, 0.481].entries()) {
    c.drawImage(ridgePlate(layer, scroll, chapter.width), -camera * scroll, 0);
    if (layer === 2) break;
    for (let j = 0; j < 7; j++) {
      const x = ((j * 291 + time * (4 + layer * 3) - camera * scroll + 2200) % 1900) - 240,
        y = 188 + layer * 101 + noise(j) * 92;
      c.save();
      c.translate(x, y);
      c.scale(1, 0.145);
      const mist = c.createRadialGradient(0, 0, 0, 0, 0, 242);
      mist.addColorStop(0, '#fff4d953');
      mist.addColorStop(1, '#ecf3de00');
      c.fillStyle = mist;
      c.fillRect(-242, -242, 484, 484);
      c.restore();
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = sun - 73 + Math.cos(time * 0.35) * 40 + i * 25,
      y = 120 + Math.sin(time * 0.7 + i) * 8 + i * 3;
    const wing = 5 * Math.cos(time * 3 + i);
    c.strokeStyle = '#13292b';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(x - 8, y + wing);
    c.quadraticCurveTo(x - 3, y - 3, x, y);
    c.quadraticCurveTo(x + 3, y - 3, x + 8, y + wing);
    c.stroke();
  }
  // Boughs near the lens frame the open sky but never cover the platforms.
  const near = camera * 0.72;
  for (let i = Math.floor(near / 680) - 1; i < Math.floor(near / 680) + 3; i++) {
    const x = i * 680 - near;
    for (let j = 0; j < 4; j++)
      spray(c, x - 34 + j * 42, -10, 0.35 + j * 0.29 + Math.sin(time + i) * 0.02, 108 + j * 9, '#132d2b');
  }
  c.restore();
}

function ledge(c: Context, p: Rect, camera: number) {
  c.save();
  c.translate(p.x, p.y);
  c.beginPath();
  c.rect(0, 0, p.w, p.h);
  c.clip();
  c.fillStyle = '#122829';
  c.fillRect(0, 0, p.w, p.h);
  const from = Math.max(0, Math.floor((camera - p.x - 100) / 60));
  const to = Math.min(p.w, camera - p.x + 1400);
  for (let j = from; j * 60 < to; j++) {
    const x = j * 60,
      h = 40 + noise(p.x + j) * 62;
    if (p.h > 30) {
      shape(c, '#1d3834', x, 10, x + 54, 13, x + 72, h * 0.64, x + 36, h, x + 13, h * 0.75);
      shape(c, '#36504266', x, 10, x + 12, 14, x + 19, h * 0.62, x + 4, h * 0.42);
    }
    c.fillStyle = j % 2 ? '#416054' : '#395748';
    c.fillRect(x, 0, 59, 12);
    c.fillStyle = '#91af81';
    c.fillRect(x, 0, 59, 3);
    c.fillStyle = '#819565';
    c.fillRect(x + 9, 8, 21, 1);
    for (let k = 0; k < 5; k++) {
      const start = x + noise(k + j * 5) * 55;
      shape(c, '#668362', start, 2, start + 2, 1, start + 3, 16 + noise(start) * 29);
    }
  }
  c.restore();
  for (let j = from; j * 60 < to - 10; j++) {
    const x = p.x + j * 60 + 4;
    for (let k = 0; k < 5; k++) {
      const left = x + k * 3,
        h = noise(j * 5 + k) * 13;
      shape(c, k % 2 ? '#687f53' : '#91aa71', left, p.y + 1, left + 2, p.y + 1, left + 6, p.y - h);
    }
  }
}

function gate(c: Context, x: number, bell: boolean) {
  c.save();
  c.translate(x, 480);
  for (const side of [-1, 1]) {
    const start = side * 62 - 7;
    c.fillStyle = '#282c29';
    c.fillRect(start, -161, 14, 161);
    c.fillStyle = '#84513a';
    c.fillRect(start + 3, -150, 5, 146);
    for (const y of [-149, -140, -29, -21]) {
      c.fillStyle = '#917853';
      c.fillRect(start - 2, y, 18, 3);
    }
    c.fillStyle = '#34433a';
    c.fillRect(start - 6, -16, 26, 16);
    c.fillStyle = '#7b5b41';
    c.fillRect(start - 16, -154, 46, 9);
  }
  c.fillStyle = '#513a2f';
  c.fillRect(-86, -167, 172, 14);
  c.fillStyle = '#bea067';
  c.fillRect(-80, -157, 160, 2);
  roof(c, 0, -171, 116, 30, '#1b3332');
  if (bell) {
    c.fillStyle = '#91815b';
    c.fillRect(-2, -158, 4, 29);
    shape(c, '#917442', -14, -129, 14, -129, 21, -115, 25, -79, 34, -65, -34, -65, -25, -79, -21, -115);
    c.fillStyle = '#d6b473';
    c.fillRect(-22, -113, 44, 3);
    c.fillRect(-33, -72, 66, 3);
    c.strokeStyle = '#ecc987';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, -94, 10, 0, circle);
    c.stroke();
  } else {
    c.fillStyle = '#192b29';
    c.fillRect(-37, -170, 74, 28);
    c.strokeStyle = '#bca46f';
    c.strokeRect(-37, -170, 74, 28);
    c.fillStyle = '#edcf92';
    c.font = '16px serif';
    c.textAlign = 'center';
    c.fillText('山   門', 0, -150);
  }
  c.restore();
}

export function drawPassWorld(c: Context, chapter: Chapter, camera: number) {
  for (const x of [12, 971, 1704, 2334, 2840, 3310, 4730]) {
    if (x < camera - 280 || x > camera + 1500) continue;
    for (let j = 0; j < 3; j++) {
      const left = x + j * 21,
        top = 84 + noise(left) * 198,
        lean = 29 - j * 32;
      c.strokeStyle = '#163931';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(left, 480);
      c.lineTo(left + lean, top);
      c.stroke();
      for (let k = 0; k < 4; k++)
        spray(
          c,
          left + lean - k * lean * 0.18,
          top + k * 42,
          k % 2 ? 2.8 : -0.38,
          54 + noise(k + left) * 40,
          '#163931',
        );
    }
  }
  gate(c, 350, false);
  gate(c, 3440, false);
  gate(c, chapter.exit, true);
  for (const p of chapter.platforms)
    if (p.x + p.w >= camera - 40 && p.x <= camera + 1320) ledge(c, p, camera);
}

export function drawPassForeground(c: Context, camera: number, time: number) {
  const nearOffset = camera * 1.23;
  for (let i = Math.floor(nearOffset / 570) - 1; i < Math.floor(nearOffset / 570) + 3; i++) {
    const x = i * 570 - nearOffset;
    for (let j = 0; j < 4; j++) spray(c, x + j * 24, 635, -1.4 + j * 0.37, 120, '#0a211f');
  }
  for (let i = 0; i < 23; i++) {
    const x = (((i * 151 + time * 30 - camera * 1.12) % 1400) + 1400) % 1400,
      y = (i * 73 + time * (16 + (i % 3))) % 600;
    c.save();
    c.translate(x, y);
    c.rotate(time * 0.8 + i);
    shape(c, i % 4 ? '#bfd38d55' : '#de973e99', -6, 0, 1, -2, 6, 0, -1, 2);
    c.restore();
  }
}

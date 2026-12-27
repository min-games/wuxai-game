import type { Chapter } from './chapters';
import type { Rect } from './world';

type Context = CanvasRenderingContext2D;
const circle = Math.PI * 2;

function polygon(c: Context, color: string, ...points: number[]) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fill();
}

function lantern(c: Context, x: number, y: number, r: number) {
  const halo = c.createRadialGradient(x, y, 0, x, y, r * 4.5);
  halo.addColorStop(0, '#ffd89288');
  halo.addColorStop(1, '#ff814e00');
  c.fillStyle = halo;
  c.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
  c.fillStyle = '#be5741';
  c.beginPath();
  c.ellipse(x, y, r, r * 1.3, 0, 0, circle);
  c.fill();
  c.fillStyle = '#ffbf72';
  c.fillRect(x - r * 0.5, y - r, r, r * 2);
  c.fillStyle = '#f8df92';
  c.fillRect(x - r * 0.9, y - r, r * 1.8, r * 0.2);
  c.fillRect(x - r * 0.9, y + r, r * 1.8, r * 0.2);
  c.fillRect(x - 1, y + r, 2, r);
}

// A continuous ink wash behind the town, with hand-cut spurs on each peak.
function ridges(c: Context, offset: number, layer: number) {
  const spacing = layer ? 282 : 228;
  const base = layer ? 238 : 186;
  const first = Math.floor(offset / spacing) - 1;
  for (let i = first; i < first + 9; i++) {
    const x = i * spacing - offset,
      y = base + Math.sin(i * 41 + layer) * 54;
    const stone = layer ? '#24465a' : '#3b596d';
    polygon(
      c,
      stone,
      x - 160,
      376,
      x - 55,
      y + 84,
      x - 20,
      y + 47,
      x - 9,
      y + 13,
      x + 15,
      y,
      x + 33,
      y + 10,
      x + 39,
      y + 42,
      x + 59,
      y + 65,
      x + 76,
      y + 57,
      x + 103,
      y + 115,
      x + 150,
      y + 120,
      x + 231,
      376,
    );
    polygon(
      c,
      '#aae1e323',
      x - 130,
      356,
      x - 53,
      y + 86,
      x - 16,
      y + 46,
      x - 8,
      y + 15,
      x + 15,
      y + 1,
      x + 3,
      y + 46,
      x - 11,
      y + 52,
      x - 8,
      y + 71,
      x - 58,
      y + 103,
    );
    for (let pine = 0; pine < 5; pine++) {
      const px = x - 6 + pine * 9,
        py = y + Math.abs(2 - pine) * 5;
      polygon(
        c,
        stone,
        px - 6,
        py + 4,
        px,
        py - 8 - pine * 2,
        px + 8,
        py + 3,
        px + 2,
        py + 3,
        px + 1,
        py + 16,
      );
    }
  }
}

// A tiled roof with upturned eaves. Keep the horizon architecture darker than the walkable roofs.
function roof(c: Context, x: number, y: number, w: number, h: number) {
  c.fillStyle = '#142e42';
  c.beginPath();
  c.moveTo(x - w / 2, y - 6);
  c.quadraticCurveTo(x - w * 0.22, y - 3, x, y - h);
  c.quadraticCurveTo(x + w * 0.22, y - 3, x + w / 2, y - 6);
  c.lineTo(x + w * 0.39, y + 3);
  c.lineTo(x - w * 0.39, y + 3);
  c.fill();
  c.strokeStyle = '#608090';
  c.lineWidth = 1;
  c.stroke();
  c.fillStyle = '#94a8aa';
  c.fillRect(x - 1, y - h - 6, 2, 7);
}

function house(c: Context, x: number, bottom: number, width: number, stories: number, index: number) {
  for (let j = 0; j < stories; j++) {
    const y = bottom - j * 32,
      w = width - j * 7;
    c.fillStyle = '#20394b';
    c.fillRect(x - w * 0.35, y - 34, w * 0.7, 35);
    for (let k = 0; k < 5; k++) {
      const left = x + w * (k - 2) * 0.115;
      c.fillStyle =
        (index * 17 + k * k + j) % 4 === 0 ? '#efb774' : (index + k + j) % 3 ? '#504951' : '#aa7758';
      c.fillRect(left - 3, y - 20, 6, 11);
      c.fillStyle = '#132b3dbb';
      c.fillRect(left - 3, y - 16, 6, 2);
    }
    c.fillStyle = '#112b3d';
    c.fillRect(x - w * 0.39, y - 4, w * 0.78, 4);
    c.fillStyle = '#93644c';
    c.fillRect(x - w * 0.38, y - 5, w * 0.76, 1);
    for (const side of [-1, 1]) {
      c.fillStyle = '#101f34';
      c.fillRect(x + side * w * 0.32, y - 29, 3, 26);
      if (j === stories - 1 && index % 3 === 0) lantern(c, x + side * w * 0.39, y - 18, 3.8);
    }
    roof(c, x, y - 30, w, j === stories - 1 ? 26 : 14);
  }
}

function junk(c: Context, x: number, y: number, scale: number, t: number) {
  c.save();
  c.translate(x, y + Math.sin(t * 1.8 + x * 0.005) * 2);
  c.scale(scale, scale);
  polygon(c, '#102537', -88, -18, -35, -10, 53, -10, 91, -28, 69, -5, 55, 0, -62, 0);
  polygon(c, '#4b5560', -67, -13, 45, -12, 85, -23, 69, -16, 45, -9, -67, -10);
  c.fillStyle = '#192c3a';
  c.fillRect(-7, -155, 4, 145);
  c.fillRect(46, -96, 3, 86);
  for (const [offset, size] of [
    [-5, 1],
    [47, 0.57],
  ]) {
    c.save();
    c.translate(offset, -20);
    c.scale(size, size);
    polygon(c, '#703e40', -13, -110, 8, -132, 37, -104, 46, -63, 40, -11, -21, -22);
    c.strokeStyle = '#bd775688';
    c.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.moveTo(-13 - i, -111 + i * 17);
      c.lineTo(i === 0 ? 22 : 40, -116 + i * 19);
      c.stroke();
    }
    c.restore();
  }
  c.fillStyle = '#132232';
  c.fillRect(-66, -40, 49, 30);
  roof(c, -41, -38, 70, 10);
  lantern(c, -65, -27, 5);
  c.restore();
}

export function drawRiverBackground(c: Context, camera: number, time: number) {
  c.save();
  const sky = c.createLinearGradient(0, 0, 0, 390);
  sky.addColorStop(0, '#101f39');
  sky.addColorStop(0.45, '#43667f');
  sky.addColorStop(0.84, '#8fb5c3');
  sky.addColorStop(1, '#96c9c5');
  c.fillStyle = sky;
  c.fillRect(0, 0, 1280, 600);

  for (let i = 0; i < 74; i++) {
    const x = (i * 433 - camera * 0.018 + 1400) % 1400,
      y = 14 + ((i * 113) % 135);
    c.fillStyle = i % 3 ? '#f9f2ce77' : '#f9f2ce44';
    c.fillRect(x, y, i % 4 ? 1 : 2, 1);
  }
  const moon = 960 - camera * 0.055;
  const halo = c.createRadialGradient(moon, 128, 40, moon, 128, 244);
  halo.addColorStop(0, '#f7ebbd77');
  halo.addColorStop(1, '#c3ecfb00');
  c.fillStyle = halo;
  c.fillRect(moon - 245, -117, 490, 490);
  c.fillStyle = '#fff1cb';
  c.beginPath();
  c.arc(moon, 128, 56, 0, circle);
  c.fill();
  for (let i = 0; i < 13; i++) {
    const x = ((i * 131 - camera * 0.08 + time * 4 + 1900) % 1800) - 240,
      y = 93 + ((i * 41) % 163);
    c.fillStyle = '#fbe9c920';
    c.beginPath();
    c.ellipse(x, y, 90 + (i % 5) * 32, 3 + (i % 5), 0, 0, circle);
    c.fill();
  }
  for (let i = 0; i < 5; i++) {
    const x = moon - 96 + Math.cos(time * 0.21) * 72 + i * 29,
      y = 127 + Math.abs(i - 1) * 11 + Math.sin(time + i) * 4;
    const wing = 6 * Math.sin(time * 3 + i * 2.6);
    c.strokeStyle = '#102236';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(x - 10, y + wing);
    c.quadraticCurveTo(x - 2, y - 3, x, y);
    c.quadraticCurveTo(x + 3, y - 3, x + 9, y + wing);
    c.stroke();
  }
  ridges(c, camera * 0.1, 0);
  const mist = c.createLinearGradient(0, 187, 0, 306);
  mist.addColorStop(0, '#b2cbc800');
  mist.addColorStop(1, '#94bdbd99');
  c.fillStyle = mist;
  c.fillRect(0, 187, 1280, 150);
  ridges(c, camera * 0.19, 1);
  const shore = camera * 0.34;
  for (let i = Math.floor(shore / 108) - 1; i < Math.floor(shore / 108) + 14; i++) {
    house(c, i * 108 - shore, 350, 120 + (i % 3) * 15, i % 6 === 3 ? 5 : 1 + Math.abs(i % 3), i);
  }
  const banks = c.createLinearGradient(0, 255, 0, 356);
  banks.addColorStop(0, '#9edbdf00');
  banks.addColorStop(1, '#9edbdf47');
  c.fillStyle = banks;
  c.fillRect(0, 255, 1280, 100);
  // Three arches and their approach lanterns cross the far bank.
  const bridge = camera * 0.47;
  for (let i = Math.floor(bridge / 790) - 1; i < Math.floor(bridge / 790) + 2; i++) {
    const x = i * 790 - bridge + 96;
    for (let j = 0; j < 3; j++) {
      const a = x + j * 88;
      c.strokeStyle = '#162f40';
      c.lineWidth = 9;
      c.beginPath();
      c.arc(a + 44, 357, 44, Math.PI, 2 * Math.PI);
      c.stroke();
      c.fillStyle = '#162f40';
      c.fillRect(a, 304, 88, 11);
      c.fillRect(a, 290, 4, 20);
      c.fillRect(a, 293, 88, 2);
      lantern(c, a + 2, 288, 4);
    }
  }
  const water = c.createLinearGradient(0, 350, 0, 600);
  water.addColorStop(0, '#467884');
  water.addColorStop(0.4, '#1b4a60');
  water.addColorStop(1, '#091d33');
  c.fillStyle = water;
  c.fillRect(0, 350, 1280, 250);
  c.fillStyle = '#e1dec254';
  c.fillRect(0, 350, 1280, 2);
  for (let i = 0; i < 140; i++) {
    const x = ((i * 131 + time * (4 + (i % 4)) - camera * 0.54 + 3300) % 1400) - 50,
      y = 354 + ((i * 37) % 240);
    c.fillStyle = i % 4 ? '#8cc9d12f' : '#f1af7544';
    c.fillRect(x, y, 10 + (i % 11) * 4, 1 + (i % 2));
  }
  for (let i = 0; i < 52; i++) {
    const w = 50 + Math.cos(i * 16.3 + time) * 40,
      x = moon + Math.sin(i * 19.9 + time * 2) * (12 + i * 0.8);
    c.fillStyle = i % 3 ? '#fbe5ad4d' : '#e7ecd788';
    c.fillRect(x - w / 2, 352 + i * 4, w, 2);
  }
  for (let i = Math.floor(shore / 108) - 1; i < Math.floor(shore / 108) + 14; i++) {
    const x = i * 108 - shore;
    for (let j = 0; j < 12; j++) {
      const n = (i * 31 + j) * 7.9;
      c.fillStyle = j % 5 ? '#feb77536' : '#ffc07c80';
      c.fillRect(x - 10 + Math.sin(n + time) * 11, 353 + j * 3, 6 + Math.sin(n) * 5, 2);
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = ((i * 391 + time * 9 - camera * 0.35 + 2800) % 1920) - 310;
    c.save();
    c.translate(x, 359 + (i % 2) * 17);
    c.scale(1, 0.092);
    const fog = c.createRadialGradient(0, 0, 0, 0, 0, 334);
    fog.addColorStop(0, '#c3edf13d');
    fog.addColorStop(1, '#c3edf100');
    c.fillStyle = fog;
    c.fillRect(-334, -334, 668, 668);
    c.restore();
  }
  const boatOffset = camera * 0.66 + time * 3;
  for (let i = Math.floor(boatOffset / 820) - 1; i < Math.floor(boatOffset / 820) + 3; i++) {
    junk(c, i * 820 + 276 - boatOffset, 407 + (i % 2) * 24, i % 2 ? 0.58 : 0.87, time);
  }
  // Paper lanterns drift on the current. These do not mark checkpoints.
  for (let i = 0; i < 15; i++) {
    const x = ((i * 367 + time * 9 - camera * 0.81 + 6000) % 1480) - 110;
    const y = 410 + Math.sin(time * 1.4 + i) * 2 + (i % 5) * 29;
    c.fillStyle = '#eca26060';
    c.fillRect(x - 8, y, 16, 1);
    c.fillStyle = '#eca2603a';
    c.fillRect(x - 4, y + 3, 8, 6);
    c.fillStyle = '#ffce8b';
    c.fillRect(x - 2, y - 5, 4, 5);
  }
  c.restore();
}

export function skiffPhase(time: number, index: number) {
  const phase = (time + index * 1.6) % 5.6;
  return phase < 3.3 ? 'safe' : phase < 4.5 ? 'warning' : 'submerged';
}

export function riverSurfaces(level: Chapter, time: number) {
  if (!level.skiffs.length) return level.platforms;
  return level.platforms.concat(level.skiffs.filter((_, i) => skiffPhase(time, i) !== 'submerged'));
}

function drawSkiff(c: Context, { x, y, w }: Rect, index: number, time: number, compact: boolean) {
  const phase = skiffPhase(time, index);
  c.save();
  c.translate(x, y);
  if (phase === 'submerged') {
    // No bright deck when the platform is absent. Show only a curling wake.
    c.strokeStyle = '#c5eeee90';
    c.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.ellipse(w / 2, 16 + i * 5, w * 0.4 + Math.sin(time * 5 + i) * 9, 5 + i, 0, 0, circle);
      c.stroke();
    }
    c.restore();
    return;
  }
  const warning = phase === 'warning';
  const rope = warning ? '#ffcf74' : '#95e8da';
  polygon(c, '#151e2c', -10, -5, 10, 0, w - 10, 0, w + 10, -5, w - 12, 27, 16, 27);
  polygon(c, '#7d5141', 0, 0, w, 0, w - 10, 12, 12, 12);
  c.fillStyle = '#b08258';
  c.fillRect(8, 12, w - 16, 3);
  c.fillStyle = rope;
  c.fillRect(0, 0, w, 4);
  for (const edge of [12, w - 15]) {
    c.fillStyle = '#594432';
    c.fillRect(edge, -27, 5, 30);
    c.fillStyle = rope;
    c.fillRect(edge - 2, -24, 9, 4);
  }
  c.strokeStyle = rope;
  if (warning) {
    c.shadowColor = '#ffac53';
    c.shadowBlur = 13;
  }
  c.lineWidth = warning ? 3 + Math.sin(time * 21) : 2;
  c.beginPath();
  c.moveTo(14, -22);
  c.quadraticCurveTo(w / 2, -6, w - 13, -22);
  c.stroke();
  if (warning) {
    c.translate(w / 2, -47);
    if (compact) c.scale(2.25, 2.25);
    c.shadowBlur = 0;
    c.fillStyle = '#132130e6';
    c.fillRect(-43, -18, 86, 25);
    c.font = 'bold 14px sans-serif';
    c.fillStyle = '#ffdfa0';
    c.textAlign = 'center';
    c.fillText('JUMP', 0, 0);
  }
  c.restore();
}

function quay(c: Context, p: Rect, camera: number) {
  const start = Math.max(0, Math.floor((camera - p.x - 130) / 98));
  const end = Math.min(p.w, camera + 1350 - p.x);
  c.fillStyle = '#30242b';
  c.fillRect(p.x, p.y, p.w, 22);
  c.fillStyle = '#966b50';
  c.fillRect(p.x, p.y + 8, p.w, 3);
  c.fillStyle = '#d9ba84';
  c.fillRect(p.x, p.y, p.w, 4);
  c.fillStyle = '#835740';
  c.fillRect(p.x, p.y + 18, p.w, 3);
  for (let i = start; i * 98 < end; i++) {
    const x = p.x + i * 98;
    c.fillStyle = '#463333';
    c.fillRect(x + 12, p.y + 3, 10, 54);
    c.fillStyle = '#1a2631';
    c.fillRect(x + 8, p.y + 52, 18, 15);
    c.fillStyle = '#735343';
    c.fillRect(x + 11, p.y + 5, 3, 45);
    c.fillStyle = '#635049';
    c.fillRect(x + 10, p.y + 35, 14, 3);
    c.fillStyle = '#30232e';
    c.fillRect(x + 10, p.y + 70, 15, 6);
    c.fillStyle = '#0a1c2c8f';
    c.fillRect(x + 7, p.y + 80, 18, 21);
    if (x + 100 < p.x + p.w) {
      polygon(c, '#1c1d29', x + 18, p.y + 49, x + 18, p.y + 39, x + 103, p.y + 17, x + 105, p.y + 23);
      c.strokeStyle = '#483539';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x + 22, p.y + 22);
      c.quadraticCurveTo(x + 67, p.y + 60, x + 109, p.y + 22);
      c.stroke();
    }
    c.fillStyle = '#493335';
    for (let k = 0; k < 3; k++) if (x + 29 * k < p.x + p.w) c.fillRect(x + k * 29, p.y, 2, 4);
  }
}

// Gold lips identify solid one-way landings. Dark lacquer brackets and
// hanging tassels separate these eaves from the distant tiled silhouettes.
function awning(c: Context, { x, y, w }: Rect) {
  polygon(
    c,
    '#112633',
    x - 7,
    y - 5,
    x + 7,
    y,
    x + w - 7,
    y,
    x + w + 7,
    y - 5,
    x + w - 13,
    y + 21,
    x + 16,
    y + 21,
  );
  c.fillStyle = '#825148';
  c.fillRect(x + 11, y + 10, w - 22, 7);
  c.fillStyle = '#649394';
  c.fillRect(x + 3, y + 4, w - 6, 6);
  c.fillStyle = '#e0c594';
  c.fillRect(x, y, w, 4);
  c.fillStyle = '#1c4658';
  for (let k = 7; k < w - 5; k += 13) c.fillRect(x + k, y + 4, 3, 6);
  for (const edge of [x + 21, x + w - 24]) {
    c.fillStyle = '#332834';
    c.fillRect(edge - 4, y + 17, 11, 9);
    c.fillStyle = '#cc8e63';
    c.fillRect(edge - 2, y + 17, 7, 3);
    c.fillStyle = '#aa5445';
    c.fillRect(edge, y + 26, 3, 16);
  }
  if (x % 3 === 1) lantern(c, x + w - 23, y + 38, 7);
}

function gateway(c: Context, x: number, y: number, mark: string) {
  c.save();
  c.translate(x, y);
  for (const side of [-1, 1]) {
    c.fillStyle = '#302334';
    c.fillRect(side * 77 - 6, -139, 13, 140);
    c.fillStyle = '#854937';
    c.fillRect(side * 77 - 4, -132, 5, 130);
    c.fillStyle = '#855c44';
    c.fillRect(side * 77 - 8, -10, 17, 9);
    c.fillRect(side * 77 - 8, -128, 17, 5);
    lantern(c, side * 85, -106, 9);
  }
  c.fillStyle = '#59393a';
  c.fillRect(-93, -147, 186, 15);
  c.fillStyle = '#92745a';
  c.fillRect(-95, -138, 190, 3);
  roof(c, 0, -149, 250, 42);
  c.fillStyle = '#162734';
  c.fillRect(-29, -151, 58, 21);
  c.strokeStyle = '#b79465';
  c.strokeRect(-29, -151, 58, 21);
  c.fillStyle = '#d7bd8b';
  c.font = '14px serif';
  c.textAlign = 'center';
  c.fillText(mark, 0, -135);
  c.restore();
}

export function drawRiverWorld(c: Context, chapter: Chapter, time: number, camera: number, compact = false) {
  c.save();
  const near = (x: number, w: number) => x + w > camera - 100 && x < camera + 1380;
  if (near(0, 350)) gateway(c, 232, 480, '津   口');
  if (near(5360, 310)) gateway(c, 5510, 480, '潮   門');
  if (near(chapter.exit - 240, 500)) {
    junk(c, chapter.exit + 84, 476, 1.5, time);
    gateway(c, chapter.exit, 480, '渡   口');
  }
  for (const p of chapter.platforms) {
    if (!near(p.x, p.w)) continue;
    if (p.h > 30) quay(c, p, camera);
    else awning(c, p);
  }
  chapter.skiffs.forEach((p, i) => {
    if (near(p.x, p.w)) drawSkiff(c, p, i, time, compact);
  });
  c.restore();
}

export function drawRiverForeground(c: Context, camera: number, time: number) {
  c.save();
  // Willow fronds frame the river. Keep their tips above the highest roof
  // so they never obscure an enemy or a landing spot.
  const bough = camera * 0.87;
  for (let i = Math.floor(bough / 736) - 1; i < Math.floor(bough / 736) + 2; i++) {
    const branch = i * 736 + 350 - bough;
    c.strokeStyle = '#0e2431';
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(branch - 148, -8);
    c.quadraticCurveTo(branch - 50, 49, branch + 74, -9);
    c.stroke();
    c.fillStyle = '#0f2331';
    c.lineWidth = 1.5;
    for (let j = 0; j < 13; j++) {
      const x = branch - 120 + j * 14,
        h = 33 + Math.sin(j * 7.95) * 26 + (j % 3) * 19;
      const sway = Math.sin(time * 0.83 + j * 0.25) * 13;
      c.beginPath();
      c.moveTo(x, 0);
      c.quadraticCurveTo(x + 9, h * 0.5, x + sway, h);
      c.stroke();
      c.beginPath();
      for (let k = 1; k <= 6; k++) {
        const sign = k % 2 ? 1 : -1,
          t = k / 6,
          px = x + 18 * t * (1 - t) + sway * t * t,
          py = h * t;
        c.moveTo(px, py);
        c.quadraticCurveTo(px + sign * 19, py + 9, px + sign * 19, py + 26);
        c.quadraticCurveTo(px + sign * 11, py + 11, px, py);
      }
      c.fill();
    }
  }
  const offset = camera * 1.24;
  for (let i = Math.floor(offset / 510) - 1; i < Math.floor(offset / 510) + 3; i++) {
    const base = i * 510 - offset + 41;
    for (let j = 0; j < 10; j++) {
      const x = base + j * 11,
        h = 28 + Math.sin((i + j) * 46) * 25,
        lean = Math.sin(time * 1.35 + j * 0.5) * 7 + j * 4 - 25;
      polygon(c, '#0b1c2a', x, 600, x + lean, 573 - h, x + 6, 600);
      if (j % 3 === 1) {
        c.strokeStyle = '#1d313a';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(x, 600);
        c.lineTo(x + lean - 4, 562 - h);
        c.stroke();
        c.strokeStyle = '#523c33';
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(x + lean, 572 - h);
        c.lineTo(x + lean - 6, 557 - h);
        c.stroke();
      }
    }
  }
  c.restore();
}

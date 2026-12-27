import { clamp, type Rect } from './world';
import type { Chapter, EnemyKind } from './chapters';

type Attacker = Rect & {
  kind: EnemyKind;
  hp: number;
  max: number;
  cycle: number;
  dir: number;
};

// Lock the geometry and tempo at the beginning of the tell. Crossing the
// Marshal's half-health threshold cannot move or shorten an existing warning.
export type RiverAttack =
  | { kind: 'rush'; wind: number; end: number; speed: number }
  | { kind: 'spout'; wind: number; columns: Rect[] }
  | { kind: 'crescent'; wind: number; speed: number };

export function planRiverAttack(e: Attacker, player: Rect, level: Chapter): RiverAttack {
  const marshal = e.kind === 'marshal';
  const surge = marshal && e.hp <= e.max / 2;
  if (marshal && e.cycle % 3 === 1) {
    const center = player.x + player.w / 2;
    const columns = (surge ? [-158, 0, 158] : [0]).map((offset) => ({
      x: center + offset - 43,
      y: 296,
      w: 86,
      h: 184,
    }));
    return { kind: 'spout', wind: surge ? 0.8 : 1, columns };
  }
  if (marshal && e.cycle % 3 === 2) {
    return { kind: 'crescent', wind: surge ? 0.58 : 0.76, speed: surge ? 532 : 438 };
  }

  // Rush only along the attacker's own quay. Neither fighter can charge off a pier.
  const floor = level.platforms.find((p) => p.x < e.x + e.w && e.x < p.x + p.w && p.y === e.y + e.h)!;
  const distance = marshal ? 370 : 215;
  const start = marshal ? level.locations.at(-1)!.start : floor.x;
  const end = clamp(e.x + e.dir * distance, start, floor.x + floor.w - e.w);
  return { kind: 'rush', wind: surge ? 0.55 : 0.77, end, speed: surge ? 1020 : marshal ? 854 : 690 };
}

export function rushBox(e: Attacker): Rect {
  // The leading portion of the blade is dangerous, the trailing scarf is not.
  const reach = e.kind === 'marshal' ? 46 : 28;
  return { x: e.dir > 0 ? e.x : e.x - reach, y: e.y + 12, w: e.w + reach, h: e.h - 12 };
}

type Performing = Attacker & {
  wind: number;
  attack: number;
  dash: number;
  move?: RiverAttack;
};

function tell(c: CanvasRenderingContext2D, x: number, y: number, text: string, compact: boolean) {
  c.save();
  c.translate(x, y);
  if (compact) c.scale(2.5, 2.5);
  c.textAlign = 'center';
  c.font = 'bold 13px sans-serif';
  const width = c.measureText(text).width + 22;
  c.fillStyle = '#081a2ae6';
  c.fillRect(-width / 2, -16, width, 23);
  c.fillStyle = '#ffdda4';
  c.fillText(text, 0, 0);
  c.restore();
}

export function drawRiverAttack(c: CanvasRenderingContext2D, e: Performing, time: number, compact = false) {
  const move = e.move;
  if (!move || (e.wind <= 0 && e.attack <= 0 && e.dash <= 0)) return;
  const fill = clamp(1 - e.wind / move.wind, 0, 1);
  c.save();
  if (move.kind === 'rush') {
    const box = rushBox(e);
    const start = e.dir > 0 ? box.x : box.x + box.w;
    const length = Math.abs(move.end - e.x) + box.w;
    if (e.wind > 0) {
      c.translate(start, box.y + box.h);
      c.scale(e.dir, 1);
      const glow = c.createLinearGradient(0, -box.h, 0, 0);
      glow.addColorStop(0, '#e77b5200');
      glow.addColorStop(1, '#f48c5380');
      c.fillStyle = glow;
      c.fillRect(0, -box.h, length, box.h);
      c.fillStyle = '#f3b98255';
      c.fillRect(0, -5, length, 5);
      c.fillStyle = '#ffde95';
      c.fillRect(0, -5, length * fill, 5);
      c.strokeStyle = '#ffdc97';
      c.lineWidth = 2;
      for (let i = 30; i < length - 1; i += 34) {
        c.beginPath();
        c.moveTo(i - 10, -26);
        c.lineTo(i, -19);
        c.lineTo(i - 10, -12);
        c.stroke();
      }
      c.scale(e.dir, 1);
      tell(
        c,
        (e.dir * length) / 2,
        -box.h - (compact ? 62 : 12),
        compact ? 'JUMP / PARRY' : 'RUSH · JUMP / PARRY',
        compact,
      );
    } else if (e.dash > 0) {
      c.fillStyle = '#93e7f0';
      c.beginPath();
      c.moveTo(start - e.dir * 98, box.y + box.h / 2);
      c.lineTo(start + e.dir * box.w, box.y + box.h / 2 - 6);
      c.lineTo(start + e.dir * box.w, box.y + box.h / 2 + 6);
      c.fill();
    }
  } else if (move.kind === 'spout') {
    for (const { x, y, w, h } of move.columns) {
      if (e.wind > 0) {
        c.fillStyle = '#ed90622e';
        c.fillRect(x, y, w, h);
        c.strokeStyle = '#f5c491';
        c.setLineDash([6, 5]);
        c.strokeRect(x, y, w, h);
        c.setLineDash([]);
        c.fillStyle = '#ffb16a88';
        c.fillRect(x, y + h, w, -h * fill);
        c.fillStyle = '#fff2bc';
        c.fillRect(x, y + h, w, -4);
        if (!compact || move.columns[Math.floor(move.columns.length / 2)].x === x)
          tell(c, x + w / 2, y - 12, 'MOVE', compact);
      } else {
        c.globalAlpha = clamp(e.attack / 0.35, 0, 1);
        const water = c.createLinearGradient(x, y, x, y + h);
        water.addColorStop(0, '#f7f8e4');
        water.addColorStop(0.4, '#6eb8d3');
        water.addColorStop(1, '#3c98bd55');
        c.fillStyle = water;
        c.beginPath();
        c.moveTo(x, y + h);
        for (let i = 0; i <= 10; i++) c.lineTo(x + (i * w) / 10, y + Math.sin(i * 9 + time * 20) * 13);
        c.lineTo(x + w, y + h);
        c.fill();
        c.fillStyle = '#e1f8ec';
        for (let i = 0; i < 11; i++)
          c.fillRect(x + (i * w) / 11, y + ((i * 47) % 91) - 60 * (1 - c.globalAlpha), 3, 8);
      }
    }
  } else if (e.wind > 0) {
    const x = e.x + e.w / 2 + e.dir * 55;
    drawCrescent(c, x, e.y + e.h / 2, time, false);
    c.strokeStyle = '#ffe0a1';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(x, e.y + e.h / 2, 25, -Math.PI / 2, fill * Math.PI * 2 - Math.PI / 2);
    c.stroke();
    tell(c, e.x + e.w / 2, e.y - 57, compact ? 'PARRY' : 'RETURNING BLADE · PARRY', compact);
  }
  c.restore();
}

export function drawCrescent(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  reflected: boolean,
) {
  c.save();
  c.translate(x, y);
  c.rotate(time * 10);
  c.fillStyle = reflected ? '#aeedd6' : '#ffbf70';
  c.shadowColor = c.fillStyle;
  c.shadowBlur = 14;
  c.beginPath();
  c.arc(0, 0, 19, -2.25, 2.25);
  c.quadraticCurveTo(17, 0, Math.cos(2.25) * 19, -Math.sin(2.25) * 19);
  c.fill();
  c.strokeStyle = reflected ? '#96eac6' : '#ffe499';
  c.lineWidth = 1;
  c.beginPath();
  c.arc(0, 0, 19, 0, 2 * Math.PI);
  c.stroke();
  c.restore();
}

import { chapters, type ChapterId } from './chapters';
import type { Game } from './game';
import { equipment, Progression, slots, type ItemId } from './progression';
import type { Vow } from './vows';
import { clamp } from './world';

const saveKey = 'jianghu.journey.v1';

export interface Journey {
  chapter: ChapterId;
  finished: boolean;
  vow: Vow | null;
  checkpoint: number;
  lanterns: number[];
  seals: ChapterId[];
  defeated: number[];
  deaths: number;
  elapsed: number;
  kills: number;
  totalXP: number;
  inventory: ItemId[];
  equipped: Progression['equipped'];
}

// Snapshot permanent decisions, never mid-jump coordinates, timers or active projectiles.
export function captureJourney(game: Game): Journey {
  const { progression } = game;
  return {
    chapter: game.chapter,
    finished: game.state === 'chapter-complete' || game.state === 'won',
    vow: game.vow,
    checkpoint: game.checkpoint,
    lanterns: [...game.restedAt],
    seals: [...game.seals],
    defeated: game.enemies.flatMap((e, i) => (e.dead ? [i] : [])),
    deaths: game.deaths,
    elapsed: game.elapsed,
    kills: progression.kills,
    totalXP: progression.totalXP,
    inventory: [...progression.inventory],
    equipped: { ...progression.equipped },
  };
}

function validCount(n: number) {
  return Number.isSafeInteger(n) && n >= 0;
}

function validJourney(s: Journey): boolean {
  if (!s || ![1, 2, 3].includes(s.chapter) || typeof s.finished !== 'boolean') return false;
  const level = chapters[s.chapter];
  if (s.vow !== null && (s.chapter !== 3 || !['reed', 'heron'].includes(s.vow))) return false;
  if (
    !validCount(s.kills) ||
    !validCount(s.totalXP) ||
    !validCount(s.deaths) ||
    !Number.isFinite(s.elapsed) ||
    s.elapsed < 0
  )
    return false;
  if (
    !Array.isArray(s.lanterns) ||
    !s.lanterns.every((x) => level.checkpoints.includes(x)) ||
    (s.checkpoint !== 110 && !s.lanterns.includes(s.checkpoint + 30))
  )
    return false;
  if (!Array.isArray(s.seals) || !s.seals.every((id) => [1, 2, 3].includes(id) && id <= s.chapter))
    return false;
  if (!Array.isArray(s.defeated) || !s.defeated.every((i) => validCount(i) && i < level.enemies.length))
    return false;
  if (
    s.finished &&
    (!s.defeated.some((i) => level.enemies[i].kind === level.boss) || (s.chapter === 3 && !s.vow))
  )
    return false;
  if (
    !Array.isArray(s.inventory) ||
    !s.inventory.every((id) => typeof id === 'string' && Object.hasOwn(equipment, id))
  )
    return false;
  return (
    !!s.equipped &&
    slots.every((slot) => {
      const id = s.equipped[slot];
      return s.inventory.includes(id) && equipment[id].slot === slot;
    })
  );
}

export function readJourney(): Journey | null {
  try {
    const s = JSON.parse(localStorage.getItem(saveKey) ?? 'null');
    return validJourney(s) ? s : null;
  } catch {
    return null;
  }
}

export function writeJourney(save: Journey): boolean {
  try {
    localStorage.setItem(saveKey, JSON.stringify(save));
    return true;
  } catch {
    // Storage can be unavailable, including in embedded or private browsers.
    return false;
  }
}

export function resumeJourney(game: Game, s: Journey) {
  game.reset(s.chapter);
  game.vow = s.vow;
  game.seals = new Set(s.seals);
  game.secret = game.seals.has(s.chapter);
  game.restedAt = new Set(s.lanterns);
  game.rested = game.restedAt.size > 0;
  game.checkpoint = s.checkpoint;
  game.elapsed = s.elapsed;
  game.deaths = s.deaths;
  for (const i of s.defeated) {
    game.enemies[i].dead = true;
    game.enemies[i].hp = 0;
  }
  const { progression } = game;
  progression.gainXP(s.totalXP);
  progression.kills = s.kills;
  for (const id of s.inventory) progression.discover(id);
  for (const slot of slots) progression.equip(s.equipped[slot]);
  Object.assign(game.player, {
    x: s.checkpoint,
    hp: progression.stats.maxHealth,
    chi: progression.stats.maxChi,
    inv: 2,
  });
  game.camera = clamp(s.checkpoint - 340, 0, game.level.width - 1280);
  game.onProgress();
  if (s.finished) game.setState(s.chapter === 3 ? 'won' : 'chapter-complete');
  else game.start();
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game';
import { captureJourney, readJourney, resumeJourney, writeJourney } from '../src/journey';

let stored: string | null = null;
let blocked = false;
Object.assign(globalThis, {
  window: { addEventListener() {} },
  document: { addEventListener() {} },
  requestAnimationFrame() {},
  localStorage: {
    getItem() {
      if (blocked) throw Error('Storage denied');
      return stored;
    },
    setItem(_key: string, data: string) {
      if (blocked) throw Error('Storage denied');
      stored = data;
    },
  },
});
const make = () => new Game({ getContext: () => ({}) } as unknown as HTMLCanvasElement);

test('a lantern save restores permanent progress but no active projectiles or cooldowns', () => {
  const game = make();
  game.selectChapter(3);
  game.start();
  game.chooseVow('heron');
  game.hitEnemy(game.enemies[0], 500);
  game.equip('reed-sabre');
  const seal = game.level.seal;
  Object.assign(game.player, { x: seal.x, y: seal.y });
  game.update(1 / 60);
  game.equip('wake-knot');
  Object.assign(game.player, { x: 5240, y: 426 });
  game.press('KeyF');
  game.update(1 / 60);
  game.press('KeyE');
  game.update(1 / 60);
  game.damage(500, 1);
  assert.equal(game.state, 'dead');
  const save = captureJourney(game);
  assert.equal(writeJourney(save), true);
  const recovered = make();
  resumeJourney(recovered, readJourney()!);
  assert.deepEqual(captureJourney(recovered), save);
  assert.equal(recovered.state, 'playing');
  assert.equal(recovered.player.x, 5210);
  assert.equal(recovered.player.hp, recovered.progression.stats.maxHealth);
  assert.equal(recovered.player.chi, recovered.progression.stats.maxChi);
  assert.equal(recovered.enemies[0].dead, true);
  assert.equal(recovered.progression.equipped.charm, 'wake-knot');
  assert.equal(recovered.secret, true);
  assert.equal(recovered.shots.length, 0);
  recovered.hitEnemy(recovered.enemies[0], 500);
  assert.equal(recovered.progression.kills, 1);
});

test('a cleared chapter resumes at the transition, including the unresolved vow and final ending', () => {
  const game = make();
  game.start();
  for (const chapter of [1, 2, 3]) {
    if (chapter === 3) {
      assert.equal(game.state, 'vow');
      resumeJourney(game, captureJourney(game));
      assert.equal(game.state, 'vow');
      game.chooseVow('reed');
    }
    game.hitEnemy(game.boss, 5000);
    game.player.x = game.level.exit;
    game.press('KeyF');
    game.update(1 / 60);
    const saved = captureJourney(game);
    writeJourney(saved);
    resumeJourney(game, readJourney()!);
    assert.equal(game.state, chapter === 3 ? 'won' : 'chapter-complete');
    assert.equal(game.progression.kills, chapter);
    game.start();
  }
  assert.equal(game.chapter, 1);
  assert.equal(game.progression.kills, 0);
  assert.equal(game.vow, null);
});

test('missing storage, invalid JSON and mismatched inventory cannot break startup', () => {
  const save = captureJourney(make());
  for (const bad of [null, '', '{', '[]', 'false']) {
    stored = bad;
    assert.equal(readJourney(), null);
  }
  for (const data of [
    { chapter: 4 },
    { defeated: [-1] },
    { lanterns: [12] },
    { checkpoint: 4800 },
    { vow: 'heron' },
    { finished: true },
    { inventory: ['constructor'] },
    { seals: [3] },
    { equipped: { ...save.equipped, weapon: 'red-thread' } },
    { kills: null },
    { totalXP: -20 },
  ]) {
    stored = JSON.stringify({ ...save, ...data });
    assert.equal(readJourney(), null);
  }
  blocked = true;
  try {
    assert.equal(readJourney(), null);
    assert.equal(writeJourney(save), false);
  } finally {
    blocked = false;
  }
});

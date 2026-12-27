import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ChapterId } from '../src/chapters';
import { Game } from '../src/game';
import type { Vow } from '../src/vows';

Object.assign(globalThis, {
  window: { addEventListener() {} },
  document: { addEventListener() {} },
  requestAnimationFrame() {
    return 0;
  },
});

function newGame() {
  return new Game({ getContext: () => ({}) } as unknown as HTMLCanvasElement);
}

// Take off once grounded beyond each landmark. The second jump follows the
// apex, so the route tolerates changes to the time spent on each platform.
const takeoffs: Record<ChapterId, number[]> = {
  1: [555, 800, 1090, 1430, 2450], // High pass, bell road
  2: [890, 1130, 1960, 2730, 3070, 3590], // Galleries above the grates
  3: [810, 1110, 2050, 2280, 2570, 2840, 3750, 4040], // Quays and market roofs
};

function playChapter(game: Game, chapter: ChapterId, vow: Vow = 'reed') {
  game.start();
  assert.equal(game.chapter, chapter);
  if (chapter === 3) {
    assert.equal(game.state, 'vow');
    assert.ok(game.chooseVow(vow));
  }

  const { player, level, boss } = game;
  const route = takeoffs[chapter];
  let next = 0;
  const near = (x: number, range: number) => Math.abs(x - player.x) < range;
  const tap = (key: string) => {
    game.press(key);
    game.release(key);
  };
  const hold = (key: string, down: boolean) => {
    if (down === game.keys.has(key)) return;
    if (down) game.press(key);
    else game.release(key);
  };

  for (let tick = 0; tick < 90 * 60 && game.state === 'playing'; tick++) {
    const fighting = !boss.dead && near(boss.x, 450);
    hold('KeyD', !fighting || boss.x > player.x + 60);
    hold('KeyA', fighting && boss.x < player.x - 60);

    if (player.grounded && next < route.length && player.x >= route[next]) {
      next++;
      tap('Space');
    } else if (!player.grounded && player.jumps === 1 && player.vy >= 0) {
      tap('Space');
    }

    const rest = level.checkpoints.some((x) => !game.restedAt.has(x) && near(x, 85));
    if ((player.grounded && rest) || (boss.dead && near(level.exit, 70))) tap('KeyF');

    // Close with the boss, parry incoming blows and spend chi on ranged hits.
    const nearby = game.enemies.filter((e) => !e.dead && near(e.x, 140));
    if (player.attackCD === 0 && nearby.length > 0) tap('KeyK');
    if (fighting && player.chi >= 35 && player.cast === 0) tap('KeyE');
    const strike = nearby.some((e) => e.wind > 0 && e.wind < 0.15 && e.stun === 0);
    const shot = game.shots.some((s) => !s.friendly && near(s.x, 65) && Math.abs(s.y - player.y) < 60);
    if (player.parryCD === 0 && (strike || shot)) tap('KeyL');
    game.update(1 / 60);
  }

  const where = level.title + ' at x=' + Math.round(player.x) + ', boss HP ' + boss.hp;
  assert.equal(game.state, chapter === 3 ? 'won' : 'chapter-complete', where);
  assert.ok(boss.dead, where);
  assert.deepEqual(game.restedAt, new Set(level.checkpoints), where);
  assert.ok(game.seals.has(chapter), where);
}

test('the connected journey reaches the last ferry with all seals and boss rewards', () => {
  const game = newGame();
  for (const chapter of [1, 2, 3] as const) playChapter(game, chapter);
  assert.deepEqual(game.seals, new Set([1, 2, 3]));
  for (const reward of ['moon-jian', 'ashen-jian', 'tide-mantle'] as const) {
    assert.ok(game.progression.inventory.has(reward), reward);
  }
  assert.equal(game.deaths, 0);
});

for (const vow of ['reed', 'heron'] as const) {
  test('Moonfall Crossing can be completed from level one with the ' + vow + ' vow', () => {
    const game = newGame();
    game.selectChapter(3);
    assert.equal(game.progression.level, 1);
    playChapter(game, 3, vow);
    assert.equal(game.vow, vow);
    assert.deepEqual(game.seals, new Set([3]));
    assert.ok(game.progression.inventory.has('wake-knot'));
  });
}

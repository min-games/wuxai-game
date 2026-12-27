import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game';
import { riverSurfaces, skiffPhase } from '../src/river';
import { vows, type Vow } from '../src/vows';

let keydown: (e: Partial<KeyboardEvent>) => void;
Object.assign(globalThis, {
  window: {
    addEventListener(event: string, handler: typeof keydown) {
      if (event === 'keydown') keydown = handler;
    },
  },
  document: { addEventListener() {} },
  requestAnimationFrame() {
    return 0;
  },
});

function crossing(vow?: Vow) {
  const g = new Game({ getContext: () => ({}) } as unknown as HTMLCanvasElement);
  g.selectChapter(3);
  g.start();
  if (vow) g.chooseVow(vow);
  return g;
}

const dt = 1 / 60;
function frames(g: Game, count: number) {
  for (let i = 0; i < count; i++) g.update(dt);
}

// Set up one attack, allowing the normal AI to acquire its own aim and tell.
function arena(cycle: number, hp = 660) {
  const g = crossing('reed');
  g.update(dt);
  Object.assign(g.boss, { cycle, hp, timer: 0 });
  Object.assign(g.player, { x: g.boss.x - 290, y: 426, grounded: true });
  g.update(dt);
  assert.ok(g.boss.wind > 0);
  return g;
}

test('direct crossing waits for a single vow and keeps the decision through death', () => {
  const g = crossing();
  g.start();
  frames(g, 180);
  assert.equal(g.state, 'vow');
  assert.equal(g.elapsed, 0);
  assert.equal(g.chooseVow('invalid' as Vow), false);
  assert.equal(g.chooseVow('heron'), true);
  assert.equal(g.chooseVow('reed'), false);
  assert.equal(g.state, 'playing');
  assert.equal(g.appearance.sash, vows.heron.color);
  g.damage(200, 1);
  g.start();
  assert.equal(g.vow, 'heron');
  assert.equal(g.state, 'playing');
  g.selectChapter(3);
  g.start();
  assert.equal(g.vow, null);
  assert.equal(g.state, 'vow');
});

test('the Reed Watch heals only successful counters and never above maximum health', () => {
  const g = crossing('reed'),
    p = g.player;
  Object.assign(p, { hp: 80, chi: 35, parry: 0.2, dash: 0.1 });
  assert.equal(g.damage(20, 1), false);
  assert.equal(p.hp, 80);
  p.dash = 0;
  assert.equal(g.damage(20, 1), true);
  assert.equal(p.hp, 92);
  assert.equal(p.chi, 57);
  assert.equal(g.damage(20, 1), false);
  assert.equal(p.hp, 92);
  p.inv = 0;
  g.damage(20, 1);
  assert.equal(p.hp, 100);
  const storm = crossing('heron');
  storm.player.hp = 80;
  storm.player.parry = 0.2;
  storm.damage(20, 1);
  assert.equal(storm.player.hp, 80);
});

test('the Storm Herons dash hits each crossed foe once and respects equipped light damage', () => {
  for (const vow of ['heron', 'reed'] as const) {
    const g = crossing(vow);
    g.progression.discover('reed-sabre');
    g.equip('reed-sabre');
    const targets = [g.enemies[0], g.enemies[2]];
    targets.forEach((e, i) => Object.assign(e, { x: 150 + i * 45, stun: 1 }));
    g.press('ShiftLeft');
    frames(g, 13);
    g.release('ShiftLeft');
    const damage = vow === 'heron' ? g.progression.stats.lightDamage : 0;
    for (const e of targets) assert.equal(e.hp, e.max - damage);
  }
});

test('the skiff is solid through its warning and sinks only at the end of the tell', () => {
  const g = crossing('reed'),
    skiff = g.level.skiffs[0];
  assert.equal(skiffPhase(0, 0), 'safe');
  assert.equal(skiffPhase(3.3, 0), 'warning');
  assert.equal(skiffPhase(4.5, 0), 'submerged');
  assert.equal(skiffPhase(5.6, 0), 'safe');
  assert.ok(riverSurfaces(g.level, 4.49).includes(skiff));
  assert.ok(!riverSurfaces(g.level, 4.5).includes(skiff));
  Object.assign(g.player, { x: skiff.x + 30, y: 426, grounded: true });
  g.clock = 4.47;
  g.update(dt);
  assert.equal(g.player.grounded, true);
  g.togglePause();
  const paused = g.clock;
  frames(g, 80);
  assert.equal(g.clock, paused);
  g.togglePause();
  g.update(dt);
  assert.equal(g.player.grounded, false);
  assert.ok(g.player.y > 426);
});

test('all fourteen river foes stand on permanent docks or tiles, including when boats sink', () => {
  const g = crossing('heron');
  frames(g, 360);
  assert.equal(g.enemies.length, 14);
  for (const e of g.enemies) {
    assert.equal(e.dead, false);
    assert.equal(e.grounded, true);
    assert.equal(e.y, e.spawnY);
  }
});

test('the market seal grants a distinct charm and the lantern callback sees completed rest state', () => {
  const g = crossing('reed'),
    seal = g.level.seal;
  Object.assign(g.player, { x: seal.x, y: seal.y });
  g.update(dt);
  assert.ok(g.seals.has(3));
  assert.ok(g.equip('wake-knot'));
  assert.equal(g.progression.stats.chiRegen, 5.2);
  assert.equal(g.progression.stats.dashCost, 8);
  const x = g.level.checkpoints[1];
  let rests = 0;
  g.onRest = () => {
    rests++;
    assert.equal(g.checkpoint, x - 30);
    assert.ok(g.restedAt.has(x));
    assert.equal(g.player.hp, g.progression.stats.maxHealth);
  };
  Object.assign(g.player, { x, y: 235, hp: 18 });
  g.press('KeyF');
  g.update(dt);
  assert.equal(rests, 0);
  g.player.y = 426;
  g.press('KeyF');
  g.update(dt);
  assert.equal(rests, 1);
  g.damage(300, 1);
  g.start();
  assert.ok(g.secret);
  assert.equal(g.player.x, x - 30);
  assert.equal(g.player.chi, 100);
  assert.equal(g.progression.equipped.charm, 'wake-knot');
});

test('the marked rush keeps its direction and a timed parry stops it on contact', () => {
  const g = arena(0),
    e = g.boss;
  assert.equal(e.move?.kind, 'rush');
  assert.equal(e.dir, -1);
  g.player.x = e.x + 80;
  g.update(dt);
  assert.equal(e.dir, -1);
  g.player.x = e.x - 70;
  g.player.hp = 75;
  e.wind = 0.01;
  g.press('KeyL');
  g.update(dt);
  assert.equal(e.dash, 0);
  assert.ok(e.stun > 1);
  assert.equal(e.hp, e.max - 12);
  assert.equal(g.player.hp, 87);
});

test('the Marshal cannot slide a rush past its marked endpoint at a slow frame rate', () => {
  const g = arena(0),
    e = g.boss,
    move = e.move;
  assert.ok(move?.kind === 'rush');
  g.player.x = e.x + 80;
  e.wind = 0.01;
  g.update(1 / 30);
  for (let i = 0; i < 20 && e.dash > 0; i++) {
    g.update(1 / 30);
    assert.ok(e.x >= move.end);
  }
  assert.equal(e.x, move.end);
  assert.equal(e.dash, 0);
  assert.equal(g.player.hp, 100);
});

test('spouts stay locked while the player moves and multiply only on the next high tide tell', () => {
  const g = arena(1),
    e = g.boss;
  const move = e.move;
  assert.ok(move?.kind === 'spout');
  assert.equal(move.columns.length, 1);
  g.hitEnemy(e, 350);
  assert.equal(move.columns.length, 1);
  g.player.x += 100;
  e.wind = 0.01;
  g.update(dt);
  assert.equal(g.player.hp, 100);
  const surge = arena(1, 330),
    next = surge.boss.move;
  assert.ok(next?.kind === 'spout');
  assert.equal(next.columns.length, 3);
  assert.ok(next.wind < move.wind);
  surge.boss.wind = 0.01;
  surge.update(dt);
  assert.equal(surge.player.hp, 77);
});

test('the crescent returns once and parrying its return sends it into the Marshal', () => {
  const g = arena(2),
    e = g.boss;
  assert.equal(e.move?.kind, 'crescent');
  e.wind = 0.01;
  g.update(dt);
  const blade = g.shots[0];
  assert.ok(blade.vx < 0);
  g.player.x = e.x + 120;
  e.timer = 10;
  frames(g, 60);
  assert.ok(blade.vx > 0);
  assert.equal(blade.friendly, false);
  g.player.x = blade.x + 42;
  g.press('KeyL');
  frames(g, 3);
  assert.equal(blade.friendly, true);
  assert.ok(blade.vx > 0);
  frames(g, 60);
  assert.equal(e.hp, e.max - g.progression.stats.chiDamage);
  assert.equal(g.shots.length, 0);
});

test('boarding requires the Marshal to fall, pays once, then starts a fresh journey', () => {
  const g = crossing('heron');
  g.player.x = g.level.exit;
  g.press('KeyF');
  g.update(dt);
  assert.equal(g.state, 'playing');
  g.hitEnemy(g.boss, 999);
  g.hitEnemy(g.boss, 999);
  assert.equal(g.progression.totalXP, 320);
  assert.equal(g.progression.kills, 1);
  assert.ok(g.equip('tide-mantle'));
  assert.equal(g.progression.stats.armor, 5);
  g.press('KeyF');
  g.update(dt);
  assert.equal(g.state, 'won');
  g.start();
  assert.equal(g.chapter, 1);
  assert.equal(g.state, 'playing');
  assert.equal(g.vow, null);
  assert.equal(g.progression.totalXP, 0);
  assert.equal(g.enemies.length, 8);
  assert.equal(g.progression.inventory.size, 3);
});

test('window key events tolerate non-Element targets and leave focused buttons native', () => {
  const g = crossing('reed');
  keydown({ target: new EventTarget(), code: 'KeyD' });
  assert.ok(g.keys.has('KeyD'));
  let prevented = false;
  const target = { closest: (s: string) => s.includes('button') } as unknown as EventTarget;
  keydown({
    target,
    code: 'Space',
    preventDefault() {
      prevented = true;
    },
  });
  assert.equal(prevented, false);
  assert.equal(g.keys.has('Space'), false);
});

test('one near-recovery sword input buffers a follow-up, holding never repeats', () => {
  const g = crossing('reed');
  g.press('KeyJ');
  frames(g, 14);
  g.press('KeyK');
  frames(g, 8);
  assert.equal(g.player.heavy, true);
  assert.ok(g.player.attack > 0);
  frames(g, 45);
  assert.equal(g.player.attack, 0);
});

test('browser refresh rate does not change jump arcs, skiff timing or cooldowns', () => {
  function sample(hz: number) {
    const g = crossing('reed');
    g.render = () => {};
    g.press('Space');
    g.press('KeyD');
    g.press('KeyJ');
    for (let i = 0; i <= hz / 2; i++) g.frame((i * 1000) / hz);
    return { x: g.player.x, y: g.player.y, vy: g.player.vy, clock: g.clock, attack: g.player.attackCD };
  }
  const reference = sample(60);
  assert.ok(reference.y < 400 && reference.x > 200);
  for (const rate of [30, 50, 90, 120, 144]) assert.deepEqual(sample(rate), reference);
});

test('returning from a hidden tab does not run a backlog of attacks or drop the player through a boat', () => {
  const g = crossing('heron');
  g.render = () => {};
  const skiff = g.level.skiffs[0];
  Object.assign(g.player, { x: skiff.x + 24, y: 426, grounded: true });
  g.clock = 4.44;
  g.frame(100);
  g.togglePause();
  g.togglePause();
  g.frame(90100);
  assert.equal(g.player.grounded, true);
  assert.ok(g.clock < 4.5);
});

test('a killing chi strike clears a hostile projectile due later in the same tick', () => {
  const g = arena(1, 10),
    e = g.boss,
    p = g.player;
  g.shots = [
    { x: e.x, y: e.y, w: 30, h: 30, vx: 0, life: 1, friendly: true, damage: 30 },
    { x: p.x, y: p.y, w: 30, h: 30, vx: 0, life: 1, friendly: false, damage: 150 },
  ];
  g.update(dt);
  assert.ok(e.dead);
  assert.equal(g.state, 'playing');
  assert.equal(g.shots.length, 0);
});

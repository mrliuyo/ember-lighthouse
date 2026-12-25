import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { seedRng } from '../src/core/rng.ts';
import { CONFIG } from '../src/data/config.ts';
import { WAVES } from '../src/data/waves.ts';
import { Run } from '../src/sim/run.ts';
import { World } from '../src/sim/world.ts';

const DT = 1 / 60;
beforeEach(() => seedRng(7));

function make(wave = 1): World {
  const run = new Run('wick');
  run.wave = wave;
  const w = new World(run);
  w.god = true;
  return w;
}
const advance = (w: World, seconds: number, each?: () => void) => {
  for (let i = 0; i < seconds / DT && w.outcome === 'running'; i++) {
    w.step(DT, 0, 0);
    each?.();
    w.events.length = 0;
  }
};

test('時間到就過關，清空敵人並收走掉落物', () => {
  const w = make();
  advance(w, WAVES[0]!.duration + CONFIG.clearingTime + 1);
  assert.equal(w.outcome, 'cleared');
  assert.equal(w.enemies.active.length, 0);
  assert.equal(w.pickups.active.length, 0);
  assert.ok(w.run.kills > 0);
});

test('玩家不會走出場地', () => {
  const w = make();
  for (let i = 0; i < 600; i++) w.step(DT, 1, 0);
  assert.ok(Math.hypot(w.player.x, w.player.y) <= CONFIG.arenaRadius);
});

test('受傷後有無敵時間，歸零會死亡', () => {
  const w = make();
  w.god = false;
  w.run.weapons.length = 0;
  w.weapons.length = 0;
  let hurts = 0;
  // 起始血量壓低，測的是死亡規則，不受平衡數值影響
  w.player.hp = 7;
  advance(w, 21, () => (hurts += w.events.filter((e) => e.t === 'hurt').length));
  assert.equal(w.outcome, 'dead');
  assert.equal(w.player.hp, 0);
  assert.ok(hurts >= 2);
});

test('備用火種會復活一次', () => {
  const w = make();
  w.god = false;
  w.run.items.set('ember', 1);
  w.run.recompute();
  w.player.hp = 1;
  w.player.inv = 0;
  w.spawnEnemy('foam', 5, 0);
  w.step(DT, 0, 0);
  assert.equal(w.run.revivesUsed, 1);
  assert.equal(w.outcome, 'running');
  assert.ok(w.player.hp > 1);
});

test('孵囊死亡裂成三隻囊仔', () => {
  const w = make();
  const e = w.spawnEnemy('brood', 100, 0);
  e.hp = 1;
  let mites = 0;
  advance(w, 1.5, () => (mites = Math.max(mites, w.enemies.active.filter((x) => x.id === 'mite').length)));
  assert.equal(mites, 3);
});

test('拾荒蟹偷走的燈油，打倒後會吐還', () => {
  const w = make();
  const e = w.spawnEnemy('crab', 100, 0);
  e.stashOil = 9;
  e.hp = 1;
  const before = w.run.oil;
  let dropped = 0;
  advance(w, 1.2, () => (dropped = Math.max(dropped, w.pickups.active.filter((p) => p.oil).reduce((a, p) => a + p.value, 0) + w.run.oil - before)));
  assert.ok(dropped >= 9);
});

test('首領波：時間到只會狂暴，擊倒首領才通關', () => {
  const w = make(WAVES.length);
  w.weapons.length = 0;
  advance(w, WAVES.at(-1)!.duration + 1);
  assert.equal(w.outcome, 'running');
  assert.ok(w.enraged);
  assert.ok(w.boss);
  w.boss.active = false;
  advance(w, 3);
  assert.equal(w.outcome, 'won');
});

test('物件池會重用，長時間戰鬥不會一直配置新物件', () => {
  const w = make(5);
  advance(w, 20);
  const created = w.counts().created;
  w.startWave();
  advance(w, 20);
  assert.ok(w.counts().created <= created * 1.3);
});

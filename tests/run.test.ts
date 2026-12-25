import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { seedRng } from '../src/core/rng.ts';
import { CONFIG } from '../src/data/config.ts';
import { Run } from '../src/sim/run.ts';

beforeEach(() => seedRng(42));

test('相同武器同級可合成，消耗一把並升級', () => {
  const r = new Run('wick');
  r.weapons.push({ id: 'jar', level: 1 }, { id: 'spark', level: 1 });
  assert.equal(r.canMerge(1), false);
  assert.equal(r.merge(2), 1);
  assert.deepEqual(r.weapons, [{ id: 'jar', level: 1 }, { id: 'spark', level: 2 }]);
});

test('不同級或已滿級不能合成', () => {
  const r = new Run('wick');
  r.weapons.push({ id: 'spark', level: 2 });
  assert.equal(r.canMerge(0), false);
  r.weapons.length = 0;
  r.weapons.push({ id: 'spark', level: CONFIG.maxWeaponLevel }, { id: 'spark', level: CONFIG.maxWeaponLevel });
  assert.equal(r.canMerge(0), false);
});

test('欄位滿時只能買可直接合成的武器', () => {
  const r = new Run('wick');
  while (r.weapons.length < CONFIG.weaponSlots) r.weapons.push({ id: 'jar', level: 1 });
  r.oil = 999;
  const base = { type: 'weapon', level: 1, price: 10, locked: false, sold: false } as const;
  r.offers = [{ ...base, id: 'horn' }, { ...base, id: 'spark' }];
  assert.equal(r.buy(0), 'full');
  assert.equal(r.oil, 999);
  assert.equal(r.buy(1), 'merged');
  assert.equal(r.weapons.length, CONFIG.weaponSlots);
  assert.equal(r.weapons[0]!.level, 2);
  assert.equal(r.buy(1), 'sold');
});

test('錢不夠不能買，也不會扣錢', () => {
  const r = new Run('wick');
  r.openShop();
  r.oil = 0;
  assert.equal(r.buy(0), 'poor');
  assert.equal(r.oil, 0);
});

test('鎖定的商品重抽與跨夜都留在原位', () => {
  const r = new Run('wick');
  r.openShop();
  r.oil = 999;
  r.toggleLock(2);
  const kept = r.offers[2];
  assert.ok(r.reroll());
  assert.equal(r.offers[2], kept);
  r.wave++;
  r.openShop();
  assert.equal(r.offers[2], kept);
  assert.equal(r.offers.length, CONFIG.shop.offers);
});

test('全部鎖定時不能花錢重抽', () => {
  const r = new Run('wick');
  r.openShop();
  r.oil = 999;
  r.offers.forEach((_, i) => r.toggleLock(i));
  assert.equal(r.reroll(), false);
  assert.equal(r.oil, 999);
});

test('最後一把武器不能賣', () => {
  const r = new Run('wick');
  assert.equal(r.sell(0), false);
  assert.equal(r.weapons.length, 1);
});

test('一次拿到大量經驗會連升多級', () => {
  const r = new Run('wick');
  r.addXp(8 + 15 + 3);
  assert.equal(r.level, 3);
  assert.equal(r.pendingLevels, 2);
  assert.equal(r.xp, 3);
});

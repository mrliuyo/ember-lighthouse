/**
 * 無畫面平衡模擬：讓簡單的機器人玩完整局，統計各角色能走到第幾夜。
 * 用法：npm run sim            每個角色 12 局
 *       npm run sim -- 30      每個角色 30 局
 *       npm run sim -- 30 gale 只跑一個角色（可開多個終端機平行跑）
 * 機器人只會「躲開靠近的東西＋撿掉落物」，結果只能看相對趨勢，不等於真人體感。
 */
import { seedRng } from '../src/core/rng.ts';
import { CHARACTER_IDS, characterDef, type CharacterId } from '../src/data/characters.ts';
import { WAVES } from '../src/data/waves.ts';
import { Run } from '../src/sim/run.ts';
import { World } from '../src/sim/world.ts';
import { steer } from '../src/dev/steer.ts';

function shop(run: Run): void {
  run.openShop();
  for (let guard = 0; guard < 40; guard++) {
    for (let i = 0; i < run.weapons.length; i++) if (run.canMerge(i)) i = run.merge(i) - 1;
    // 先武器後道具
    const order = run.offers.map((_, i) => i).sort((a, b) => Number(run.offers[b]!.type === 'weapon') - Number(run.offers[a]!.type === 'weapon'));
    const i = order.find((k) => ['ok', 'merged'].includes(run.checkBuy(k)));
    if (i !== undefined) run.buy(i);
    else if (run.oil > run.rerollCost() + 18) run.reroll();
    else break;
  }
}

function play(id: CharacterId): { wave: number; won: boolean; level: number; hp: string[]; time: number } {
  const run = new Run(id);
  const world = new World(run);
  const hp: string[] = [];
  for (;;) {
    let min = 1;
    let steps = 0;
    let dir: [number, number] = [0, 0];
    while (world.outcome === 'running' && steps++ < 60 * 240) {
      if (steps % 4 === 0) dir = steer(world);
      world.step(1 / 60, dir[0], dir[1]);
      world.events.length = 0;
      min = Math.min(min, world.player.hp / run.stats.maxHp);
      while (run.pendingLevels > 0) {
        const old = run.stats.maxHp;
        run.takePerk(run.rollPerks()[0]!.id);
        world.applyMaxHpChange(old);
      }
    }
    hp.push(`${Math.round(min * 100)}`);
    if (world.outcome !== 'cleared') return { wave: run.wave, won: world.outcome === 'won', level: run.level, hp, time: run.time };
    shop(run);
    run.wave++;
    world.startWave();
  }
}

const games = Number(process.argv[2] ?? 12);
console.log(`共 ${WAVES.length} 夜，每個角色 ${games} 局`);
const only = process.argv[3];
for (const id of CHARACTER_IDS.filter((c) => !only || c === only)) {
  const results = Array.from({ length: games }, (_, i) => {
    seedRng(1000 + i);
    return play(id);
  });
  const avg = (f: (r: (typeof results)[number]) => number) => (results.reduce((a, r) => a + f(r), 0) / games).toFixed(1);
  console.log(
    `${characterDef(id).name}  通關 ${results.filter((r) => r.won).length}/${games}  平均到第 ${avg((r) => r.wave)} 夜  平均等級 ${avg((r) => r.level)}`,
    `\n   各夜最低血量% ${WAVES.map((_, i) => { const v = results.flatMap((r) => (r.hp[i] ? [Number(r.hp[i])] : [])); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : '-'; }).join(' ')}\n   倒下分布 ${results.filter((r) => !r.won).map((r) => r.wave).sort((a, b) => a - b).join(',')}`,
  );
}

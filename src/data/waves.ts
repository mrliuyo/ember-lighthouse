import type { EnemyId } from './enemies.ts';

export interface WaveDef {
  /** 秒數。首領波時間到不會結束，而是讓首領狂暴。 */
  duration: number;
  /** 每隔幾秒生一群（會隨該波進度縮短到 65%） */
  interval: number;
  /** 每群數量 */
  group: number;
  /** 場上敵人上限 */
  maxAlive: number;
  mix: Partial<Record<EnemyId, number>>;
  boss?: EnemyId;
  /** 商店畫面的下一夜預告 */
  hint: string;
}

/** 第 n 波敵人血量倍率 = 1 + (n-1)×linear + (n-1)²×quad */
export const SCALING = { hpLinear: 0.2, hpQuad: 0.055, damagePerWave: 0.13, speedPerWave: 0.012 };

export const WAVES: readonly WaveDef[] = [
  { duration: 22, interval: 1.7, group: 3, maxAlive: 40, mix: { foam: 1 }, hint: '黑沫會直直朝你湧來' },
  { duration: 26, interval: 1.5, group: 3, maxAlive: 50, mix: { foam: 8, dart: 2 }, hint: '梭鰭停下來時就要衝了，往側邊閃' },
  { duration: 30, interval: 1.4, group: 4, maxAlive: 60, mix: { foam: 7, dart: 2, spitter: 1.5 }, hint: '唾墨魷會在遠處吐墨' },
  { duration: 32, interval: 1.3, group: 4, maxAlive: 75, mix: { foam: 6, dart: 2, brood: 2, crab: 0.5 }, hint: '孵囊會裂開；拾荒蟹會偷走掉落物' },
  { duration: 34, interval: 1.2, group: 5, maxAlive: 95, mix: { foam: 6, dart: 3, spitter: 2, crab: 0.5 }, hint: '衝撞和遠程會同時出現' },
  { duration: 36, interval: 1.05, group: 6, maxAlive: 120, mix: { foam: 6, dart: 2, brood: 3, spitter: 2, conch: 1 }, hint: '鳴螺會治療同伴，優先靠近它' },
  { duration: 38, interval: 1, group: 6, maxAlive: 140, mix: { foam: 7, dart: 3, spitter: 1, brood: 2, conch: 1, crab: 0.5 }, hint: '潮水開始變密了' },
  { duration: 40, interval: 0.85, group: 8, maxAlive: 175, mix: { foam: 6, dart: 3, spitter: 1.5, brood: 2, conch: 1 }, hint: '唾墨魷改為一次吐三發，別被包圍' },
  { duration: 42, interval: 0.75, group: 9, maxAlive: 210, mix: { foam: 8, mite: 4, dart: 4, spitter: 2.5, brood: 3, crab: 0.5 }, hint: '最後一波大潮，留點餘力' },
  { duration: 90, interval: 1.7, group: 5, maxAlive: 80, mix: { foam: 6, dart: 2, spitter: 1 }, boss: 'bell', hint: '沉鐘浮上來了。擊倒它，天就亮了' },
];

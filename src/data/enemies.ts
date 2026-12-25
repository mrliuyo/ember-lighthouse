export type Behavior = 'chase' | 'dash' | 'spit' | 'split' | 'thief' | 'mend' | 'boss';

export interface EnemyDef {
  id: string;
  name: string;
  behavior: Behavior;
  hp: number;
  speed: number;
  damage: number;
  radius: number;
  xp: number;
  oil: number;
  oilChance: number;
  /** 擊退倍率，0 為推不動 */
  knock: number;
  /** 同時存活上限，超過時改生黑沫；給會保持距離、容易越積越多的敵人 */
  maxAlive?: number;
}

export const ENEMIES = {
  /** 直線追人 */
  foam: { id: 'foam', name: '黑沫', behavior: 'chase', hp: 8, speed: 88, damage: 2, radius: 15, xp: 1, oil: 1, oilChance: 0.5, knock: 1 },
  /** 靠近後蓄力，朝鎖定方向猛衝 */
  dart: { id: 'dart', name: '梭鰭', behavior: 'dash', hp: 13, speed: 105, damage: 5, radius: 16, xp: 2, oil: 2, oilChance: 0.5, knock: 0.8 },
  /** 保持距離吐墨彈 */
  spitter: { id: 'spitter', name: '唾墨魷', behavior: 'spit', hp: 11, speed: 80, damage: 4, radius: 17, xp: 2, oil: 2, oilChance: 0.55, knock: 1, maxAlive: 12 },
  /** 死亡後裂成小隻 */
  brood: { id: 'brood', name: '孵囊', behavior: 'split', hp: 26, speed: 58, damage: 5, radius: 24, xp: 2, oil: 2, oilChance: 0.6, knock: 0.4 },
  mite: { id: 'mite', name: '囊仔', behavior: 'chase', hp: 4, speed: 150, damage: 2, radius: 9, xp: 1, oil: 1, oilChance: 0.12, knock: 1.4 },
  /** 專偷地上的掉落物，打倒後全數吐還 */
  crab: { id: 'crab', name: '拾荒蟹', behavior: 'thief', hp: 22, speed: 165, damage: 2, radius: 17, xp: 2, oil: 4, oilChance: 1, knock: 0.6 },
  /** 躲在後方治療同伴 */
  conch: { id: 'conch', name: '鳴螺', behavior: 'mend', hp: 24, speed: 72, damage: 3, radius: 18, xp: 3, oil: 3, oilChance: 0.8, knock: 0.6, maxAlive: 4 },
  /** 首領 */
  bell: { id: 'bell', name: '沉鐘', behavior: 'boss', hp: 9000, speed: 62, damage: 8, radius: 62, xp: 30, oil: 30, oilChance: 1, knock: 0 },
} as const satisfies Record<string, EnemyDef>;

export type EnemyId = keyof typeof ENEMIES;
export const ENEMY_IDS = Object.keys(ENEMIES) as EnemyId[];

/** 各行為的數值 */
export const BEHAVIOR = {
  dash: { triggerRange: 270, windup: 0.65, dashTime: 0.5, dashSpeed: 540, rest: 0.8 },
  spit: { keepDistance: 290, cooldown: 2.4, bulletSpeed: 215, tripleFromWave: 8 },
  split: { count: 3, child: 'mite' as EnemyId },
  thief: { fleeRange: 170, maxStash: 14 },
  mend: { keepDistance: 330, cooldown: 3, radius: 190, healRatio: 0.22 },
  boss: {
    /** 每個招式之間的漂移時間 [第一階段, 第二階段] */
    drift: [1.6, 0.95],
    ringBullets: [18, 24],
    rings: [2, 3],
    ringGap: 0.55,
    bulletSpeed: 175,
    slamWindup: 1.05,
    slamRadius: 150,
    slamDamage: 11,
    summon: ['foam', 'foam', 'foam', 'dart', 'mite', 'mite'] as EnemyId[],
    /** 血量低於此比例進入第二階段 */
    phase2: 0.5,
    /** 時間到仍未擊倒時的加速倍率 */
    enrage: 1.6,
  },
};
export const ENEMY_BULLET_RADIUS = 7;

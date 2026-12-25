/** 全域數值：場地、玩家、經濟、上限。 */
export const CONFIG = {
  arenaRadius: 820,

  player: {
    radius: 16,
    speed: 215,
    /** 受傷後的無敵秒數 */
    invulnerable: 0.55,
    pickupRadius: 85,
    /** 護甲公式：實際傷害 = 傷害 × k / (k + 護甲) */
    armorK: 12,
    /** 「命中回復」每秒最多回復幾點 */
    lifestealCapPerSecond: 5,
    reviveHpRatio: 0.5,
  },

  critMultiplier: 2,
  weaponSlots: 5,
  maxWeaponLevel: 4,
  killBlast: { radius: 80, damage: 8, damagePerWave: 1.5 },

  /** 升到下一級需要的經驗 = base + 等級 × perLevel */
  xp: { base: 8, perLevel: 7 },
  levelChoices: 3,

  spawn: { telegraph: 0.9, minDistance: 230 },
  /** 一波結束後，把掉落物吸過來的秒數 */
  clearingTime: 1.3,
  maxPickups: 260,

  shop: {
    offers: 4,
    startingOil: 12,
    /** 每守住一夜的固定收入 = base + 波次 × perWave */
    waveIncome: { base: 6, perWave: 2 },
    /** 售價 = 原價 × (1 + (波次 - 1) × priceGrowth) */
    priceGrowth: 0.09,
    weaponChance: 0.45,
    /** 商品為武器時，直接出現「已裝備的種類」的機率（方便合成） */
    ownedWeaponChance: 0.45,
    weaponLevelPrice: [1, 2, 4, 8],
    /** 每一級武器出現的機率：從第 fromWave 波開始，每波增加 perWave */
    weaponLevelOdds: [
      { level: 2, fromWave: 3, perWave: 0.1 },
      { level: 3, fromWave: 6, perWave: 0.06 },
    ],
    rerollBase: 2,
    rerollPerWave: 0.6,
    rerollStep: 2,
    sellRatio: 0.5,
    maxInterest: 25,
  },
} as const;

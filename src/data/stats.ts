/** 玩家屬性。所有加成都是「相加」，百分比用小數表示（0.1 = 10%）。 */
export interface Stats {
  maxHp: number;
  regen: number;
  armor: number;
  speed: number;
  damage: number;
  attackSpeed: number;
  range: number;
  crit: number;
  luck: number;
  pickup: number;
  pierce: number;
  lifesteal: number;
  slow: number;
  killBlast: number;
  interest: number;
  discount: number;
  revive: number;
}
export type StatKey = keyof Stats;
export type Mods = Partial<Stats>;

export const BASE_STATS: Stats = {
  maxHp: 24,
  regen: 0.15,
  armor: 0,
  speed: 0,
  damage: 0,
  attackSpeed: 0,
  range: 0,
  crit: 0.04,
  luck: 0,
  pickup: 0,
  pierce: 0,
  lifesteal: 0,
  slow: 0,
  killBlast: 0,
  interest: 0,
  discount: 0,
  revive: 0,
};

/** 屬性下限／上限，避免疊到失控。沒列的不限制。 */
export const STAT_LIMITS: Partial<Record<StatKey, [number, number]>> = {
  maxHp: [5, 999],
  regen: [0, 99],
  speed: [-0.5, 0.8],
  damage: [-0.8, 99],
  attackSpeed: [-0.7, 3],
  range: [-0.5, 1.5],
  crit: [0, 1],
  pickup: [-0.5, 5],
  lifesteal: [0, 0.4],
  slow: [0, 0.6],
  killBlast: [0, 0.6],
  interest: [0, 0.5],
  discount: [0, 0.5],
};

export const STAT_INFO: Record<StatKey, { label: string; percent: boolean }> = {
  maxHp: { label: '燈火上限', percent: false },
  regen: { label: '每秒回復', percent: false },
  armor: { label: '護甲', percent: false },
  speed: { label: '移動速度', percent: true },
  damage: { label: '傷害', percent: true },
  attackSpeed: { label: '攻擊速度', percent: true },
  range: { label: '射程', percent: true },
  crit: { label: '爆擊率', percent: true },
  luck: { label: '運氣', percent: true },
  pickup: { label: '拾取範圍', percent: true },
  pierce: { label: '穿透', percent: false },
  lifesteal: { label: '命中回復機率', percent: true },
  slow: { label: '命中減速', percent: true },
  killBlast: { label: '擊殺引爆機率', percent: true },
  interest: { label: '燈油利息', percent: true },
  discount: { label: '商店折扣', percent: true },
  revive: { label: '復燃次數', percent: false },
};

export function formatStat(key: StatKey, v: number, signed = true): string {
  const n = STAT_INFO[key].percent ? `${Math.round(v * 100)}%` : `${Math.round(v * 100) / 100}`;
  return signed && v > 0 ? `+${n}` : n;
}

/** 由數值產生說明文字，改資料檔時畫面文字會自動同步。 */
export function describeMods(mods: Mods): { text: string; good: boolean }[] {
  return (Object.keys(mods) as StatKey[]).map((k) => ({
    text: `${STAT_INFO[k].label} ${formatStat(k, mods[k]!)}`,
    good: mods[k]! > 0,
  }));
}

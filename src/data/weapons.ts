export type WeaponKind = 'shot' | 'lob' | 'return' | 'arc' | 'pulse';
type PerLevel = readonly [number, number, number, number];

export interface WeaponDef {
  id: string;
  name: string;
  desc: string;
  /** shot 直射、lob 拋擲爆炸、return 去而復返、arc 連鎖、pulse 以自身為中心的震波 */
  kind: WeaponKind;
  price: number;
  damage: PerLevel;
  cooldown: PerLevel;
  /** shot/lob/return 為發射數；arc 為最多連鎖幾個目標；pulse 不使用 */
  count: PerLevel;
  range: number;
  speed: number;
  /** 多發時的總散射角（弧度） */
  spread: number;
  pierce: number;
  knock: number;
  /** 爆炸或震波半徑；直射武器為子彈半徑 */
  radius: number;
  crit: number;
}

export const WEAPONS = {
  spark: {
    id: 'spark', name: '火鐮短銃', desc: '穩定的單發火花', kind: 'shot', price: 14,
    damage: [6, 9, 14, 22], cooldown: [0.6, 0.54, 0.48, 0.4], count: [1, 1, 1, 1],
    range: 330, speed: 620, spread: 0, pierce: 0, knock: 60, radius: 6, crit: 0.05,
  },
  salt: {
    id: 'salt', name: '鹽粒噴筒', desc: '近距離扇形噴灑', kind: 'shot', price: 17,
    damage: [4, 6, 9, 13], cooldown: [1.05, 0.98, 0.9, 0.8], count: [4, 5, 5, 6],
    range: 215, speed: 560, spread: 0.7, pierce: 0, knock: 110, radius: 5, crit: 0,
  },
  harpoon: {
    id: 'harpoon', name: '纜繩魚叉', desc: '緩慢但貫穿一整排敵人', kind: 'shot', price: 20,
    damage: [15, 23, 35, 54], cooldown: [1.35, 1.25, 1.15, 1], count: [1, 1, 1, 1],
    range: 430, speed: 760, spread: 0, pierce: 4, knock: 160, radius: 8, crit: 0.08,
  },
  jar: {
    id: 'jar', name: '磷火陶罐', desc: '拋向敵人，落地爆開', kind: 'lob', price: 22,
    damage: [12, 18, 27, 41], cooldown: [1.7, 1.6, 1.45, 1.3], count: [1, 1, 1, 2],
    range: 340, speed: 330, spread: 0.5, pierce: 0, knock: 130, radius: 82, crit: 0,
  },
  paddle: {
    id: 'paddle', name: '迴流船槳', desc: '飛出後會折返，來回各打一次', kind: 'return', price: 19,
    damage: [7, 11, 16, 25], cooldown: [1.45, 1.35, 1.25, 1.1], count: [1, 1, 1, 2],
    range: 250, speed: 440, spread: 0.6, pierce: 99, knock: 70, radius: 15, crit: 0.03,
  },
  filament: {
    id: 'filament', name: '裸燈絲', desc: '電弧在敵人之間跳躍', kind: 'arc', price: 21,
    damage: [6, 9, 13, 20], cooldown: [1.1, 1.02, 0.94, 0.82], count: [3, 4, 5, 6],
    range: 270, speed: 0, spread: 0, pierce: 0, knock: 20, radius: 150, crit: 0.03,
  },
  horn: {
    id: 'horn', name: '霧號', desc: '以自己為中心震退周圍敵人', kind: 'pulse', price: 18,
    damage: [8, 12, 18, 28], cooldown: [1.6, 1.5, 1.4, 1.25], count: [1, 1, 1, 1],
    range: 135, speed: 0, spread: 0, pierce: 0, knock: 260, radius: 135, crit: 0,
  },
} as const satisfies Record<string, WeaponDef>;

export type WeaponId = keyof typeof WEAPONS;
export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
export const weaponDef = (id: WeaponId): WeaponDef => WEAPONS[id];

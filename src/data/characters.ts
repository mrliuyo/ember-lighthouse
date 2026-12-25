import type { Mods } from './stats.ts';
import type { WeaponId } from './weapons.ts';

export type Passive = 'flare' | 'anchor' | 'tailwind' | 'refract';
export interface CharacterDef {
  id: string;
  name: string;
  title: string;
  passive: Passive;
  passiveText: string;
  mods: Mods;
  weapon: WeaponId;
}

/** 各特性的數值 */
export const PASSIVES = {
  /** 受傷時放出光環 */
  flare: { cooldown: 3, radius: 150, damage: 10, damagePerWave: 3, knock: 320 },
  /** 站定一段時間後獲得加成 */
  anchor: { delay: 0.35, armor: 5, damage: 0.3 },
  /** 移動時的攻速加成 */
  tailwind: { attackSpeed: 0.3 },
  /** 爆擊時折射出一發子彈 */
  refract: { range: 260, damageRatio: 0.6, speed: 640 },
} as const;

const pct = (v: number) => `${Math.round(v * 100)}%`;

export const CHARACTERS = {
  wick: {
    id: 'wick', name: '燭九', title: '老燈塔的學徒', passive: 'flare',
    passiveText: `受傷時迸出光環，震退並灼傷周圍敵人（冷卻 ${PASSIVES.flare.cooldown} 秒）`,
    mods: { maxHp: 4, regen: 0.25, pickup: 0.2 }, weapon: 'spark',
  },
  anchor: {
    id: 'anchor', name: '鐵錨嬸', title: '退役的打撈工', passive: 'anchor',
    passiveText: `站定不動時，護甲 +${PASSIVES.anchor.armor}、傷害 +${pct(PASSIVES.anchor.damage)}`,
    mods: { maxHp: 10, armor: 1, speed: -0.12 }, weapon: 'salt',
  },
  gale: {
    id: 'gale', name: '阿颯', title: '送信的風帆手', passive: 'tailwind',
    passiveText: `移動中攻擊速度 +${pct(PASSIVES.tailwind.attackSpeed)}`,
    mods: { speed: 0.15, maxHp: -4 }, weapon: 'paddle',
  },
  prism: {
    id: 'prism', name: '琢鏡', title: '磨透鏡的匠人', passive: 'refract',
    passiveText: '爆擊會從敵人身上折射出一道光，射向另一個敵人',
    mods: { crit: 0.12, range: 0.1, armor: -1 }, weapon: 'harpoon',
  },
} as const satisfies Record<string, CharacterDef>;

export type CharacterId = keyof typeof CHARACTERS;
export const CHARACTER_IDS = Object.keys(CHARACTERS) as CharacterId[];
export const characterDef = (id: CharacterId): CharacterDef => CHARACTERS[id];

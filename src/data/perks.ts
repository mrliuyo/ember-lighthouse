import type { Mods } from './stats.ts';

export interface PerkDef {
  id: string;
  name: string;
  mods: Mods;
  /** 出現權重，越大越常見 */
  weight: number;
  max?: number;
}

/** 升級時三選一的能力。 */
export const PERKS: readonly PerkDef[] = [
  { id: 'body', name: '厚實燈身', mods: { maxHp: 5 }, weight: 10 },
  { id: 'warm', name: '文火', mods: { regen: 0.35 }, weight: 8 },
  { id: 'shell', name: '鑄鐵外殼', mods: { armor: 1 }, weight: 9 },
  { id: 'step', name: '輕步', mods: { speed: 0.05 }, weight: 8 },
  { id: 'blaze', name: '烈焰', mods: { damage: 0.1 }, weight: 10 },
  { id: 'quick', name: '快捻', mods: { attackSpeed: 0.09 }, weight: 10 },
  { id: 'reach', name: '遠光', mods: { range: 0.1 }, weight: 7 },
  { id: 'focus', name: '聚光', mods: { crit: 0.06 }, weight: 8 },
  { id: 'tide', name: '引潮', mods: { pickup: 0.3, luck: 0.06 }, weight: 6 },
  { id: 'sip', name: '啜光', mods: { lifesteal: 0.04 }, weight: 4, max: 4 },
  { id: 'needle', name: '針芒', mods: { pierce: 1 }, weight: 3, max: 2 },
  { id: 'burst', name: '殘焰', mods: { killBlast: 0.1 }, weight: 4, max: 3 },
];
export const perkDef = (id: string): PerkDef => {
  const d = PERKS.find((p) => p.id === id);
  if (!d) throw new Error(`找不到能力：${id}`);
  return d;
};

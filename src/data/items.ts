import type { Mods } from './stats.ts';

export interface ItemDef {
  id: string;
  name: string;
  price: number;
  mods: Mods;
  /** 最多可擁有幾個；省略為不限 */
  max?: number;
}

/** 商店道具：可重複購買並疊加。 */
export const ITEMS: readonly ItemDef[] = [
  { id: 'wax', name: '鯨蠟塊', price: 13, mods: { maxHp: 7 } },
  { id: 'gauze', name: '浸油紗布', price: 15, mods: { regen: 0.5 } },
  { id: 'ballast', name: '壓艙石', price: 16, mods: { armor: 2, speed: -0.04 } },
  { id: 'feather', name: '燕鷗羽', price: 14, mods: { speed: 0.07 } },
  { id: 'glass', name: '裂紋燈罩', price: 17, mods: { damage: 0.16, maxHp: -3 } },
  { id: 'gear', name: '走時齒輪', price: 17, mods: { attackSpeed: 0.12 } },
  { id: 'lens', name: '牛眼透鏡', price: 18, mods: { crit: 0.08, range: 0.06 } },
  { id: 'spyglass', name: '生鏽望遠鏡', price: 13, mods: { range: 0.18, attackSpeed: -0.03 } },
  { id: 'lodestone', name: '磁石墜', price: 11, mods: { pickup: 0.4, luck: 0.08 } },
  { id: 'dice', name: '骨骰', price: 15, mods: { luck: 0.25 } },
  { id: 'barb', name: '倒刺片', price: 24, mods: { pierce: 1, damage: -0.05 }, max: 3 },
  { id: 'leech', name: '吸墨海綿', price: 20, mods: { lifesteal: 0.05 }, max: 4 },
  { id: 'frost', name: '霜砂瓶', price: 18, mods: { slow: 0.15 }, max: 4 },
  { id: 'fuse', name: '受潮引信', price: 21, mods: { killBlast: 0.12 }, max: 4 },
  { id: 'ledger', name: '貝殼帳本', price: 18, mods: { interest: 0.12 }, max: 3 },
  { id: 'ticket', name: '舊船票', price: 19, mods: { discount: 0.08 }, max: 3 },
  { id: 'plate', name: '船殼鐵片', price: 25, mods: { armor: 3, maxHp: 4, attackSpeed: -0.06 } },
  { id: 'ember', name: '備用火種', price: 42, mods: { revive: 1 }, max: 1 },
];

export const itemDef = (id: string): ItemDef => {
  const d = ITEMS.find((i) => i.id === id);
  if (!d) throw new Error(`找不到道具：${id}`);
  return d;
};

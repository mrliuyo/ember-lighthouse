import { CONFIG } from '../data/config.ts';
import { characterDef, type CharacterId } from '../data/characters.ts';
import { ITEMS, itemDef } from '../data/items.ts';
import { PERKS, perkDef, type PerkDef } from '../data/perks.ts';
import { BASE_STATS, STAT_LIMITS, type Mods, type StatKey, type Stats } from '../data/stats.ts';
import { WAVES } from '../data/waves.ts';
import { WEAPON_IDS, weaponDef, type WeaponId } from '../data/weapons.ts';
import { pick, rand, weighted } from '../core/rng.ts';

export interface OwnedWeapon {
  id: WeaponId;
  /** 1 起算 */
  level: number;
}
export type Offer = (
  | { type: 'weapon'; id: WeaponId; level: number }
  | { type: 'item'; id: string }
) & { price: number; locked: boolean; sold: boolean };

export type BuyResult = 'ok' | 'merged' | 'poor' | 'full' | 'sold';

/** 一局遊戲的進度：角色、裝備、道具、金錢、商店。與畫面無關。 */
export class Run {
  readonly character: CharacterId;
  readonly weapons: OwnedWeapon[] = [];
  readonly items = new Map<string, number>();
  readonly perks = new Map<string, number>();
  stats: Stats = { ...BASE_STATS };
  oil: number = CONFIG.shop.startingOil;
  xp = 0;
  level = 1;
  pendingLevels = 0;
  /** 1 起算 */
  wave = 1;
  kills = 0;
  time = 0;
  revivesUsed = 0;
  offers: Offer[] = [];
  rerolls = 0;
  /** 最近一次進商店拿到的收入，供畫面顯示 */
  lastIncome = 0;

  constructor(character: CharacterId) {
    this.character = character;
    this.weapons.push({ id: characterDef(character).weapon, level: 1 });
    this.recompute();
  }

  recompute(): void {
    const s: Stats = { ...BASE_STATS };
    const add = (m: Mods, n: number) => {
      for (const k of Object.keys(m) as StatKey[]) s[k] += m[k]! * n;
    };
    add(characterDef(this.character).mods, 1);
    for (const [id, n] of this.items) add(itemDef(id).mods, n);
    for (const [id, n] of this.perks) add(perkDef(id).mods, n);
    for (const k of Object.keys(STAT_LIMITS) as StatKey[]) {
      const [lo, hi] = STAT_LIMITS[k]!;
      s[k] = Math.min(hi, Math.max(lo, s[k]));
    }
    this.stats = s;
  }

  // ---- 經驗 ----
  xpNeeded(): number {
    return CONFIG.xp.base + (this.level - 1) * CONFIG.xp.perLevel;
  }

  addXp(v: number): boolean {
    this.xp += v;
    let up = false;
    while (this.xp >= this.xpNeeded()) {
      this.xp -= this.xpNeeded();
      this.level++;
      this.pendingLevels++;
      up = true;
    }
    return up;
  }

  rollPerks(): PerkDef[] {
    const pool = PERKS.filter((p) => (this.perks.get(p.id) ?? 0) < (p.max ?? Infinity));
    const out: PerkDef[] = [];
    while (out.length < CONFIG.levelChoices && pool.length) {
      const p = weighted(pool, (x) => x.weight);
      pool.splice(pool.indexOf(p), 1);
      out.push(p);
    }
    return out;
  }

  takePerk(id: string): void {
    this.perks.set(id, (this.perks.get(id) ?? 0) + 1);
    this.pendingLevels = Math.max(0, this.pendingLevels - 1);
    this.recompute();
  }

  // ---- 商店 ----
  openShop(): void {
    const s = CONFIG.shop;
    const income = s.waveIncome.base + s.waveIncome.perWave * this.wave;
    const interest = Math.min(s.maxInterest, Math.floor(this.oil * this.stats.interest));
    this.lastIncome = income + interest;
    this.oil += this.lastIncome;
    this.rerolls = 0;
    this.rollOffers();
  }

  /** 保留鎖定的商品，其餘重抽。 */
  private rollOffers(): void {
    // 鎖定的留在原本那一格；重抽時把它們一起傳入，避免抽到重複道具
    const kept = this.offers.filter((o) => o.locked && !o.sold);
    const shown: Offer[] = [...kept];
    this.offers = Array.from({ length: CONFIG.shop.offers }, (_, i) => {
      const old = this.offers[i];
      if (old && kept.includes(old)) return old;
      const o = this.rollOffer(shown);
      shown.push(o);
      return o;
    });
  }

  private rollOffer(current: readonly Offer[]): Offer {
    const s = CONFIG.shop;
    // 第一次進商店保證至少兩把武器可選
    const weaponsShown = current.filter((o) => o.type === 'weapon').length;
    const force = this.wave === 1 && this.rerolls === 0 && weaponsShown < 2;
    if (force || rand() < s.weaponChance) {
      const id = rand() < s.ownedWeaponChance && this.weapons.length ? pick(this.weapons).id : pick(WEAPON_IDS);
      let level = 1;
      for (const o of s.weaponLevelOdds) {
        const chance = (this.wave - o.fromWave + 1) * o.perWave * (1 + this.stats.luck);
        if (this.wave >= o.fromWave && rand() < chance) level = o.level;
      }
      return { type: 'weapon', id, level, price: this.priceOf(this.weaponBase(id, level)), locked: false, sold: false };
    }
    const pool = ITEMS.filter(
      (i) =>
        (this.items.get(i.id) ?? 0) < (i.max ?? Infinity) &&
        !current.some((o) => o.type === 'item' && o.id === i.id),
    );
    const item = pick(pool);
    return { type: 'item', id: item.id, price: this.priceOf(item.price), locked: false, sold: false };
  }

  private weaponBase(id: WeaponId, level: number): number {
    return weaponDef(id).price * CONFIG.shop.weaponLevelPrice[level - 1]!;
  }

  private priceOf(base: number): number {
    const growth = 1 + (this.wave - 1) * CONFIG.shop.priceGrowth;
    return Math.max(1, Math.round(base * growth * (1 - this.stats.discount)));
  }

  rerollCost(): number {
    const s = CONFIG.shop;
    return Math.round(s.rerollBase + this.wave * s.rerollPerWave + this.rerolls * s.rerollStep);
  }

  /** 四格都鎖著時重抽不會換到任何東西，視為不可重抽。 */
  canReroll(): boolean {
    return this.oil >= this.rerollCost() && this.offers.some((o) => o.sold || !o.locked);
  }

  reroll(): boolean {
    if (!this.canReroll()) return false;
    this.oil -= this.rerollCost();
    this.rerolls++;
    this.rollOffers();
    return true;
  }

  toggleLock(i: number): void {
    const o = this.offers[i];
    if (o && !o.sold) o.locked = !o.locked;
  }

  /** 若現在按下購買會發生什麼事（不改變狀態）。 */
  checkBuy(i: number): BuyResult {
    const o = this.offers[i];
    if (!o || o.sold) return 'sold';
    if (this.oil < o.price) return 'poor';
    if (o.type === 'weapon' && this.weapons.length >= CONFIG.weaponSlots) {
      return this.partnerFor(o.id, o.level) < 0 ? 'full' : 'merged';
    }
    return 'ok';
  }

  buy(i: number): BuyResult {
    const r = this.checkBuy(i);
    if (r !== 'ok' && r !== 'merged') return r;
    const o = this.offers[i]!;
    this.oil -= o.price;
    o.sold = true;
    o.locked = false;
    if (o.type === 'item') {
      this.items.set(o.id, (this.items.get(o.id) ?? 0) + 1);
      this.recompute();
    } else if (r === 'merged') {
      // 欄位已滿但有同款同級：直接合成
      this.weapons[this.partnerFor(o.id, o.level)]!.level++;
    } else {
      this.weapons.push({ id: o.id, level: o.level });
    }
    return r;
  }

  private partnerFor(id: WeaponId, level: number, except = -1): number {
    if (level >= CONFIG.maxWeaponLevel) return -1;
    return this.weapons.findIndex((w, i) => i !== except && w.id === id && w.level === level);
  }

  canMerge(i: number): boolean {
    const w = this.weapons[i];
    return !!w && this.partnerFor(w.id, w.level, i) >= 0;
  }

  /** 消耗另一把同款同級武器，讓第 i 把升一級。回傳合成後的索引，失敗為 -1。 */
  merge(i: number): number {
    const w = this.weapons[i];
    if (!w) return -1;
    const j = this.partnerFor(w.id, w.level, i);
    if (j < 0) return -1;
    w.level++;
    this.weapons.splice(j, 1);
    return j < i ? i - 1 : i;
  }

  sellPrice(i: number): number {
    const w = this.weapons[i]!;
    return Math.max(1, Math.floor(this.priceOf(this.weaponBase(w.id, w.level)) * CONFIG.shop.sellRatio));
  }

  /** 至少要留一把武器。 */
  sell(i: number): boolean {
    if (this.weapons.length <= 1 || !this.weapons[i]) return false;
    this.oil += this.sellPrice(i);
    this.weapons.splice(i, 1);
    return true;
  }

  isLastWave(): boolean {
    return this.wave >= WAVES.length;
  }
}

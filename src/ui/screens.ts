import { Container, Graphics, Sprite } from 'pixi.js';
import { CHARACTER_IDS, characterDef, type CharacterId } from '../data/characters.ts';
import { CONFIG } from '../data/config.ts';
import { itemDef } from '../data/items.ts';
import type { PerkDef } from '../data/perks.ts';
import { describeMods, formatStat, STAT_INFO, type Mods, type StatKey } from '../data/stats.ts';
import { WAVES } from '../data/waves.ts';
import { weaponDef, type WeaponId } from '../data/weapons.ts';
import type { Game } from '../game.ts';
import type { Offer, Run } from '../sim/run.ts';
import { C, FONT_TITLE } from '../view/theme.ts';
import { at, Button, label, panel, Scroll } from './kit.ts';

export function formatTime(s: number): string {
  const m = Math.floor(s / 60);
  return `${m} 分 ${String(Math.floor(s % 60)).padStart(2, '0')} 秒`;
}

function backdrop(w: number, h: number, color: number = C.seaDeep, alpha = 1): Graphics {
  const g = new Graphics().rect(0, 0, w, h).fill({ color, alpha });
  // 擋住底下遊戲區的點擊
  g.eventMode = 'static';
  return g;
}

/** 由上往下排版的小幫手 */
class Column {
  readonly c = new Container();
  y = 0;
  readonly w: number;
  constructor(w: number) {
    this.w = w;
  }
  add<T extends Container>(o: T, gap = 8, x = 0, h = o.height): T {
    at(o, x, this.y);
    this.c.addChild(o);
    this.y += h + gap;
    return o;
  }
  center<T extends Container>(o: T, gap = 8, h = o.height): T {
    return this.add(o, gap, (this.w - o.width) / 2, h);
  }
}

function modLines(mods: Mods, wrap: number, size = 14): Column {
  const col = new Column(wrap);
  for (const l of describeMods(mods)) col.add(label(l.text, size, l.good ? 0x0f625f : 0xa83019, { bold: true, wrap }), 0);
  return col;
}

function icon(game: Game, id: WeaponId, size: number): Sprite {
  const s = new Sprite(game.tex.weapons[id]);
  s.anchor.set(0.5);
  s.scale.set(size / 36);
  return s;
}

export function weaponText(id: WeaponId, level: number): string {
  const d = weaponDef(id);
  const i = level - 1;
  const n = d.count[i]!;
  const extra = d.kind === 'arc' ? `，最多連 ${n} 個` : n > 1 ? `，一次 ${n} 發` : '';
  const pierce = d.kind === 'shot' && d.pierce ? `，穿透 ${d.pierce}` : '';
  return `傷害 ${d.damage[i]}，每 ${d.cooldown[i]} 秒${extra}${pierce}，射程 ${d.range}`;
}

const audioButtons = (game: Game, w: number): Container => {
  const c = new Container();
  const bw = (w - 10) / 2;
  c.addChild(
    new Button({ w: bw, h: 44, text: `音效 ${game.save.sound ? '開' : '關'}`, size: 15, on: game.save.sound, onTap: () => game.toggleSound() }),
    at(new Button({ w: bw, h: 44, text: `音樂 ${game.save.music ? '開' : '關'}`, size: 15, on: game.save.music, onTap: () => game.toggleMusic() }), bw + 10, 0),
  );
  return c;
};

// ---------- 主選單 ----------
export function menuScreen(game: Game, w: number, h: number): Container {
  const root = new Container();
  root.addChild(backdrop(w, h));
  const wide = w > h * 1.15;
  const art = new Graphics();
  // 燈塔、光束與海面
  const ax = wide ? w * 0.72 : w / 2;
  const base = wide ? h * 0.86 : h * 0.98;
  const s = wide ? h / 700 : Math.min(w / 420, h / 900);
  const top = base - 360 * s;
  art.poly([ax, top, -w * 0.2, top - 150 * s, -w * 0.2, top + 170 * s]).fill({ color: C.lampHot, alpha: 0.2 });
  art.poly([ax, top, w * 1.2, top - 60 * s, w * 1.2, top + 120 * s]).fill({ color: C.lampHot, alpha: 0.13 });
  for (let i = 0; i < 5; i++) {
    const y = base - 70 * s + i * 34 * s;
    art.moveTo(0, y);
    for (let x = 0; x <= w + 30; x += 30) art.quadraticCurveTo(x - 15, y - (i % 2 ? 9 : -9) * s, x, y);
    art.lineTo(w, h).lineTo(0, h).closePath().fill({ color: i % 2 ? 0x1a4650 : C.sea, alpha: 0.95 });
    if (i === 1) {
      art.poly([ax - 150 * s, base + 20 * s, ax - 95 * s, base - 52 * s, ax + 95 * s, base - 52 * s, ax + 160 * s, base + 20 * s]).fill(C.salt).stroke({ width: 4 * s, color: C.ink, join: 'round' });
      const halfAt = (t: number) => (30 + 24 * t) * s;
      const seg = (t0: number, t1: number, color: number) => {
        const y0 = top + 30 * s + t0 * 280 * s;
        const y1 = top + 30 * s + t1 * 280 * s;
        art.poly([ax - halfAt(t0), y0, ax + halfAt(t0), y0, ax + halfAt(t1), y1, ax - halfAt(t1), y1]).fill(color);
      };
      for (let k = 0; k < 5; k++) seg(k / 5, (k + 1) / 5, k % 2 ? C.lamp : C.paper);
      art.poly([ax - halfAt(0), top + 30 * s, ax + halfAt(0), top + 30 * s, ax + halfAt(1), top + 310 * s, ax - halfAt(1), top + 310 * s]).stroke({ width: 4 * s, color: C.ink, join: 'round' });
      art.rect(ax - 40 * s, top + 22 * s, 80 * s, 10 * s).fill(C.ink);
      art.rect(ax - 22 * s, top - 22 * s, 44 * s, 44 * s).fill(0xfff0c4).stroke({ width: 4 * s, color: C.ink });
      art.circle(ax, top, 13 * s).fill(C.lamp);
      art.poly([ax - 32 * s, top - 22 * s, ax, top - 56 * s, ax + 32 * s, top - 22 * s]).fill(C.ink);
    }
  }
  root.addChild(art);

  const cw = Math.min(330, w - 48);
  const col = new Column(cw);
  const place = <T extends Container>(o: T, gap: number) => (wide ? col.add(o, gap) : col.center(o, gap));
  place(label('餘燼燈塔', Math.min(68, cw / 4.6), C.paper, { bold: true, font: FONT_TITLE }), 0);
  place(label('黑潮連漲十夜，別讓最後一盞燈熄了', 16, C.foam, { wrap: cw, align: wide ? 'left' : 'center' }), 22);
  col.add(new Button({ w: cw, h: 56, text: '開始守夜', kind: 'primary', size: 20, onTap: () => game.toCharacters() }), 12, 0, 56);
  col.add(audioButtons(game, cw), 18, 0, 44);
  const b = game.save;
  const lines = b.bestWave
    ? [`最佳紀錄　第 ${b.bestWave} 夜，單局擊退 ${b.bestKills} 隻`, b.wins ? `通關 ${b.wins} 次，最快 ${formatTime(b.bestTime)}` : '還沒守到天亮過']
    : ['還沒有紀錄'];
  const rec = new Container();
  const rt = label(lines.join('\n'), 14, C.paper, { wrap: cw - 24, align: wide ? 'left' : 'center' });
  rec.addChild(new Graphics().roundRect(0, 0, cw, rt.height + 16, 6).fill({ color: C.ink, alpha: 0.6 }), at(rt, wide ? 12 : (cw - rt.width) / 2, 8));
  col.add(rec, 0);
  at(col.c, wide ? w * 0.09 : (w - cw) / 2, wide ? (h - col.y) / 2 : Math.max(20, h * 0.09));
  root.addChild(col.c);
  return root;
}

// ---------- 選角 ----------
export function characterScreen(game: Game, w: number, h: number): Container {
  const root = new Container();
  root.addChild(backdrop(w, h));
  const wide = w >= 860;
  const cw = Math.min(w - 32, wide ? 1120 : 460);
  const x0 = (w - cw) / 2;
  root.addChild(at(label('今晚由誰守燈', 26, C.paper, { bold: true, font: FONT_TITLE }), x0, 18));
  root.addChild(at(new Button({ w: 76, h: 44, text: '返回', size: 15, onTap: () => game.toMenu() }), x0 + cw - 76, 16));

  const body = new Container();
  const gap = 12;
  const cardW = wide ? (cw - gap * 3) / 4 : cw;
  const draw = (id: CharacterId, height?: number): { content: Container; height: number } => {
    const d = characterDef(id);
    const c = new Container();
    const portrait = new Sprite(game.tex.keepers[id]);
    portrait.anchor.set(0.5);
    const tx = wide ? 16 : 96;
    const tw = cardW - tx - 14;
    const col = new Column(tw);
    if (wide) col.y = 118;
    col.add(label(d.name, 22, C.ink, { bold: true }), 0);
    col.add(label(d.title, 13, C.inkSoft), 6);
    col.add(label(d.passiveText, 14, C.ink, { wrap: tw }), 6);
    col.add(modLines(d.mods, tw, 13).c, 6);
    col.add(label(`起始武器　${weaponDef(d.weapon).name}`, 13, C.inkSoft, { wrap: tw }), 0);
    portrait.scale.set(wide ? 1.7 : 1.2);
    at(portrait, wide ? cardW / 2 : 50, wide ? 70 : 60);
    c.addChild(portrait, at(col.c, tx, 12));
    return { content: c, height: height ?? col.y + 26 };
  };
  let y = 4;
  const measured = CHARACTER_IDS.map((id) => ({ id, ...draw(id) }));
  const maxH = Math.max(...measured.map((m) => m.height));
  measured.forEach((m, i) => {
    const ch = wide ? maxH : m.height;
    const b = new Button({ w: cardW, h: ch, content: m.content, onTap: () => game.start(m.id) });
    body.addChild(at(b, wide ? i * (cardW + gap) : 0, wide ? 4 : y));
    if (!wide) y += ch + gap;
  });
  const contentH = wide ? maxH + 10 : y;
  root.addChild(at(new Scroll(cw, h - 88, body, contentH, game.ui.scrollY, (v) => (game.ui.scrollY = v)), x0, 78));
  return root;
}

// ---------- 升級 ----------
export function levelScreen(game: Game, choices: PerkDef[], w: number, h: number): Container {
  const root = new Container();
  root.addChild(backdrop(w, h, C.ink, 0.62));
  const wide = w >= 700;
  const n = choices.length;
  const cw = Math.min(w - 40, wide ? 720 : 340);
  const gap = 12;
  const cardW = wide ? (cw - gap * (n - 1)) / n : cw;
  const cardH = wide ? 112 : 92;
  const total = 92 + (wide ? cardH : n * (cardH + gap));
  const c = new Container();
  const left = game.run!.pendingLevels;
  c.addChild(label('燈火更旺了', 30, C.paper, { bold: true, font: FONT_TITLE }));
  c.addChild(at(label(left > 1 ? `選一個能力（還有 ${left} 次）` : '選一個能力', 15, C.foam), 0, 48));
  choices.forEach((p, i) => {
    const col = new Column(cardW - 32);
    const owned = game.run!.perks.get(p.id) ?? 0;
    col.add(label(p.name, 20, C.ink, { bold: true }), 2);
    col.add(modLines(p.mods, cardW - 32, 15).c, 4);
    if (owned) col.add(label(`已有 ${owned} 層`, 13, C.inkSoft));
    at(col.c, 16, 12);
    c.addChild(at(new Button({ w: cardW, h: cardH, content: col.c, onTap: () => game.takePerk(p.id) }), wide ? i * (cardW + gap) : 0, 86 + (wide ? 0 : i * (cardH + gap))));
  });
  if (wide) c.addChild(at(label('也可以按 1、2、3 選擇', 13, C.foam), 0, 86 + cardH + 14));
  root.addChild(at(c, (w - cw) / 2, Math.max(16, (h - total) / 2)));
  return root;
}

// ---------- 商店 ----------
function offerRow(game: Game, o: Offer, i: number, w: number, minH: number): { c: Container; h: number } {
  const run = game.run!;
  const c = new Container();
  const btnW = 92;
  const isWeapon = o.type === 'weapon';
  const tx = isWeapon ? 62 : 14;
  const tw = w - tx - btnW - 24;
  const col = new Column(tw);
  if (o.type === 'weapon') {
    const d = weaponDef(o.id);
    const have = run.weapons.some((x) => x.id === o.id && x.level === o.level);
    col.add(label(`${d.name}　${o.level} 級`, 16, C.ink, { bold: true, wrap: tw }), 0);
    col.add(label(d.desc, 13, C.inkSoft, { wrap: tw }), 2);
    col.add(label(weaponText(o.id, o.level), 13, C.ink, { wrap: tw }), 2);
    if (have && !o.sold && o.level < CONFIG.maxWeaponLevel) col.add(label('可與已裝備的合成', 13, 0x0f625f, { bold: true, wrap: tw }), 0);
  } else {
    const d = itemDef(o.id);
    const n = run.items.get(o.id) ?? 0;
    col.add(label(d.name, 16, C.ink, { bold: true, wrap: tw }), 0);
    col.add(label(`道具${n ? `，已有 ${n} 個` : ''}${d.max ? `，上限 ${d.max}` : ''}`, 13, C.inkSoft, { wrap: tw }), 2);
    col.add(modLines(d.mods, tw).c, 0);
  }
  const h = Math.max(minH, col.y + 22, 112);
  c.addChild(panel(w, h, o.sold ? C.disabled : C.paper, o.locked ? C.light : C.ink, o.locked ? 4 : 2));
  if (o.type === 'weapon') c.addChild(at(icon(game, o.id, 46), 34, 38));
  c.addChild(at(col.c, tx, 10));
  col.c.alpha = o.sold ? 0.5 : 1;
  const bx = w - btnW - 10;
  const state = run.checkBuy(i);
  const full = state === 'full';
  c.addChild(
    at(new Button({
      w: btnW, h: 46, kind: 'primary', size: full ? 14 : 16,
      text: o.sold ? '已購買' : full ? '武器已滿' : `燈油 ${o.price}`,
      disabled: state !== 'ok' && state !== 'merged',
      onTap: () => game.buy(i),
    }), bx, 10),
    at(new Button({ w: btnW, h: 38, size: 14, text: o.locked ? '鎖定 開' : '鎖定 關', on: o.locked, disabled: o.sold, onTap: () => game.lock(i) }), bx, 63),
  );
  return { c, h };
}

const SHOWN_STATS: StatKey[] = ['maxHp', 'regen', 'armor', 'speed', 'damage', 'attackSpeed', 'range', 'crit', 'luck', 'pickup'];
const OPTIONAL_STATS: StatKey[] = ['pierce', 'lifesteal', 'slow', 'killBlast', 'interest', 'discount', 'revive'];

function statsPanel(run: Run, w: number): { c: Container; h: number } {
  const c = new Container();
  const keys = [...SHOWN_STATS, ...OPTIONAL_STATS.filter((k) => run.stats[k] !== 0)];
  const cols = w > 300 ? 2 : 1;
  const colW = (w - 28 - (cols - 1) * 20) / cols;
  const rows = Math.ceil(keys.length / cols);
  const h = rows * 23 + 20;
  c.addChild(panel(w, h, C.paperDeep));
  keys.forEach((k, i) => {
    const x = 14 + Math.floor(i / rows) * (colW + 20);
    const y = 10 + (i % rows) * 23;
    const v = label(formatStat(k, run.stats[k], false), 14, run.stats[k] < 0 ? 0xa83019 : C.ink, { bold: true });
    c.addChild(at(label(STAT_INFO[k].label, 14, C.inkSoft), x, y), at(v, x + colW - v.width, y));
  });
  return { c, h };
}

function loadout(game: Game, w: number): Column {
  const run = game.run!;
  const col = new Column(w);
  col.add(label(`武器　${run.weapons.length} / ${CONFIG.weaponSlots}`, 16, C.paper, { bold: true }), 4);
  const gap = 8;
  const sw = (w - gap * (CONFIG.weaponSlots - 1)) / CONFIG.weaponSlots;
  const slots = new Container();
  for (let i = 0; i < CONFIG.weaponSlots; i++) {
    const wp = run.weapons[i];
    const x = i * (sw + gap);
    if (!wp) {
      const t = label('空', 14, C.foam);
      slots.addChild(at(new Graphics().roundRect(0, 0, sw, 76, 6).stroke({ width: 2, color: C.foam, alpha: 0.4, alignment: 1 }), x, 0), at(t, x + (sw - t.width) / 2, 28));
      continue;
    }
    const inner = new Container();
    const merge = run.canMerge(i);
    const t = label(merge ? '可合成' : `${wp.level} 級`, 13, merge ? 0x0f625f : C.ink, { bold: true });
    inner.addChild(at(icon(game, wp.id, 44), sw / 2, 28), at(t, (sw - t.width) / 2, 52));
    slots.addChild(at(new Button({ w: sw, h: 76, content: inner, on: game.selectedWeapon === i, onTap: () => game.selectWeapon(i) }), x, 0));
  }
  col.add(slots, 8, 0, 76);

  const i = game.selectedWeapon;
  const wp = run.weapons[i];
  if (wp) {
    const box = new Container();
    const d = weaponDef(wp.id);
    const t = new Column(w - 28);
    t.add(label(`${d.name}　${wp.level} 級`, 16, C.ink, { bold: true }), 0);
    t.add(label(weaponText(wp.id, wp.level), 13, C.ink, { wrap: w - 28 }), 2);
    const top = wp.level >= CONFIG.maxWeaponLevel;
    t.add(label(top ? '已是最高級' : `合成後　${weaponText(wp.id, wp.level + 1)}`, 13, 0x0f625f, { wrap: w - 28 }), 8);
    const bw = (w - 28 - 10) / 2;
    const row = new Container();
    row.addChild(
      new Button({ w: bw, h: 44, size: 15, kind: 'primary', text: top ? '已達最高級' : run.canMerge(i) ? '合成升級' : '缺一把同級', disabled: !run.canMerge(i), onTap: () => game.merge(i) }),
      at(new Button({ w: bw, h: 44, size: 15, text: run.weapons.length > 1 ? `賣出 得 ${run.sellPrice(i)}` : '至少留一把', disabled: run.weapons.length <= 1, onTap: () => game.sell(i) }), bw + 10, 0),
    );
    t.add(row, 0, 0, 44);
    box.addChild(panel(w, t.y + 24), at(t.c, 14, 12));
    col.add(box, 12, 0, t.y + 24);
  } else {
    col.add(label('點武器可以合成或賣出', 13, C.foam), 10);
  }

  const items = [...run.items].map(([id, n]) => itemDef(id).name + (n > 1 ? ` ${n} 個` : ''));
  col.add(label('道具', 16, C.paper, { bold: true }), 0);
  col.add(label(items.length ? items.join('、') : '還沒有道具', 14, C.foam, { wrap: w }), 10);
  col.add(label('屬性', 16, C.paper, { bold: true }), 4);
  const st = statsPanel(run, w);
  col.add(st.c, 8, 0, st.h);
  return col;
}

export function shopScreen(game: Game, w: number, h: number): Container {
  const run = game.run!;
  const root = new Container();
  root.addChild(backdrop(w, h));
  const wide = w >= 900;
  const cw = Math.min(w - 32, wide ? 1160 : 560);
  const x0 = (w - cw) / 2;
  const footH = 74;
  const headH = 78;

  root.addChild(at(label(`第 ${run.wave} 夜守住了`, 24, C.paper, { bold: true, font: FONT_TITLE }), x0, 12));
  root.addChild(at(label(`收入 燈油 ${run.lastIncome}`, 13, C.foam), x0, 48));
  const oil = label(String(run.oil), 26, C.lampHot, { bold: true });
  const oilName = label('燈油', 14, C.foam);
  root.addChild(at(oil, x0 + cw - oil.width, 14), at(oilName, x0 + cw - oil.width - oilName.width - 8, 26));

  const body = new Container();
  const sideW = wide ? 380 : cw;
  const offersW = wide ? cw - sideW - 28 : cw;
  let y = 2;
  if (wide && offersW >= 680) {
    const gap = 12;
    const ow = (offersW - gap) / 2;
    for (let r = 0; r < run.offers.length; r += 2) {
      const idx = [r, r + 1].filter((i) => i < run.offers.length);
      // 先量一次高度，讓同一列等高
      const rowH = Math.max(...idx.map((i) => {
        const m = offerRow(game, run.offers[i]!, i, ow, 0);
        m.c.destroy({ children: true });
        return m.h;
      }));
      idx.forEach((i, k) => body.addChild(at(offerRow(game, run.offers[i]!, i, ow, rowH).c, k * (ow + gap), y)));
      y += rowH + gap;
    }
  } else {
    run.offers.forEach((o, i) => {
      const r = offerRow(game, o, i, offersW, 0);
      body.addChild(at(r.c, 0, y));
      y += r.h + 10;
    });
  }
  const next = WAVES[run.wave]!;
  const tip = label(`下一夜　${next.hint}`, 14, C.paper, { wrap: offersW });
  body.addChild(at(tip, 0, y + 2));
  y += tip.height + 16;
  const side = loadout(game, sideW);
  body.addChild(at(side.c, wide ? offersW + 28 : 0, wide ? 0 : y));
  const contentH = wide ? Math.max(y, side.y) : y + side.y;
  root.addChild(at(new Scroll(cw, h - headH - footH, body, contentH + 6, game.ui.scrollY, (v) => (game.ui.scrollY = v)), x0, headH));

  const allLocked = run.offers.every((o) => o.locked && !o.sold);
  const rw = Math.min(200, (cw - 10) * 0.45);
  const nw = wide ? sideW : cw - rw - 10;
  root.addChild(
    at(new Button({ w: rw, h: 52, size: 15, text: allLocked ? '商品全鎖定了' : `重新整理 燈油 ${run.rerollCost()}`, disabled: !run.canReroll(), onTap: () => game.reroll() }), x0, h - footH + 11),
    at(new Button({ w: nw, h: 52, size: 18, kind: 'primary', text: `迎接第 ${run.wave + 1} 夜`, onTap: () => game.nextWave() }), x0 + cw - nw, h - footH + 11),
  );
  return root;
}

// ---------- 暫停 ----------
export function pauseScreen(game: Game, w: number, h: number): Container {
  const root = new Container();
  root.addChild(backdrop(w, h, C.ink, 0.7));
  const cw = Math.min(340, w - 40);
  const col = new Column(cw);
  col.add(label('暫停中', 28, C.paper, { bold: true, font: FONT_TITLE }), 8);
  col.add(new Button({ w: cw, h: 52, text: '繼續', kind: 'primary', size: 18, onTap: () => game.resume() }), 10, 0, 52);
  col.add(audioButtons(game, cw), 10, 0, 44);
  const bw = (cw - 10) / 2;
  const row = new Container();
  // 會丟掉進度的按鈕要按兩次
  row.addChild(
    new Button({ w: bw, h: 44, size: 15, text: game.confirming === 'restart' ? '確定重來' : '重新開始', on: game.confirming === 'restart', onTap: () => game.confirm('restart') }),
    at(new Button({ w: bw, h: 44, size: 15, text: game.confirming === 'menu' ? '確定離開' : '回主選單', on: game.confirming === 'menu', onTap: () => game.confirm('menu') }), bw + 10, 0),
  );
  col.add(row, 14, 0, 44);
  const st = statsPanel(game.run!, cw);
  col.add(st.c, 0, 0, st.h);
  const sh = Math.min(col.y + 8, h - 24);
  root.addChild(at(new Scroll(cw, sh, col.c, col.y + 8, game.ui.scrollY, (v) => (game.ui.scrollY = v)), (w - cw) / 2, (h - sh) / 2));
  return root;
}

// ---------- 結算 ----------
export function resultScreen(game: Game, won: boolean, records: string[], w: number, h: number): Container {
  const run = game.run!;
  const root = new Container();
  root.addChild(backdrop(w, h, won ? 0x8a3a1e : C.ink, won ? 0.88 : 0.8));
  const cw = Math.min(380, w - 40);
  const col = new Column(cw);
  col.add(label(won ? '天亮了' : '燈熄了', 44, C.paper, { bold: true, font: FONT_TITLE }), 2);
  col.add(label(won ? '沉鐘墜回海底，潮水退去。' : `你守到了第 ${run.wave} 夜。`, 16, C.paper, { wrap: cw }), 12);
  const box = new Container();
  const rows: [string, string][] = [
    ['守燈人', characterDef(run.character).name],
    ['撐過', won ? `${WAVES.length} 夜` : `${run.wave - 1} 夜`],
    ['擊退', `${run.kills} 隻`],
    ['等級', String(run.level)],
    ['戰鬥時間', formatTime(run.time)],
    ['武器', run.weapons.map((x) => `${weaponDef(x.id).name} ${x.level} 級`).join('\n')],
  ];
  let y = 12;
  const inner = new Container();
  for (const [k, v] of rows) {
    const vt = label(v, 15, C.ink, { bold: true, align: 'right', wrap: cw - 120 });
    inner.addChild(at(label(k, 15, C.inkSoft), 16, y), at(vt, cw - 16 - vt.width, y));
    y += vt.height + 6;
  }
  box.addChild(panel(cw, y + 6), inner);
  col.add(box, 10, 0, y + 6);
  if (records.length) col.add(label(`新紀錄　${records.join('、')}`, 15, C.lampHot, { bold: true, wrap: cw }), 10);
  col.add(new Button({ w: cw, h: 54, text: '再守一次', kind: 'primary', size: 18, onTap: () => game.start(run.character) }), 10, 0, 54);
  const bw = (cw - 10) / 2;
  const row = new Container();
  row.addChild(
    new Button({ w: bw, h: 46, text: '換人守燈', size: 15, onTap: () => game.toCharacters() }),
    at(new Button({ w: bw, h: 46, text: '回主選單', size: 15, onTap: () => game.toMenu() }), bw + 10, 0),
  );
  col.add(row, 0, 0, 46);
  const sh = Math.min(col.y + 8, h - 24);
  root.addChild(at(new Scroll(cw, sh, col.c, col.y + 8, game.ui.scrollY, (v) => (game.ui.scrollY = v)), (w - cw) / 2, (h - sh) / 2));
  return root;
}

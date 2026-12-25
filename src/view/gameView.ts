import { BitmapFont, BitmapText, Container, Graphics } from 'pixi.js';
import { CONFIG } from '../data/config.ts';
import { BEHAVIOR } from '../data/enemies.ts';
import type { CharacterId } from '../data/characters.ts';
import type { Fx, World } from '../sim/world.ts';
import { SpriteBank } from './bank.ts';
import type { Textures } from './textures.ts';
import { C, FONT } from './theme.ts';

interface Particle { x: number; y: number; vx: number; vy: number; t: number; life: number; size: number; color: number }
interface Ring { x: number; y: number; r: number; t: number; life: number; color: number; fill: boolean }
interface Bolt { pts: number[]; t: number }
interface Num { text: BitmapText; t: number; vx: number }

const MAX_PARTICLES = 260;
const MAX_NUMBERS = 60;
const R = CONFIG.arenaRadius;

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

/** 把 World 的狀態畫出來；只讀不寫。 */
export class GameView {
  readonly root = new Container();
  private readonly world = new Container();
  private readonly tex: Textures;
  private readonly decals: SpriteBank;
  private readonly pickups: SpriteBank;
  private readonly enemies: SpriteBank;
  private readonly player: SpriteBank;
  private readonly bullets: SpriteBank;
  private readonly fx: SpriteBank;
  private readonly bolts = new Graphics();
  private readonly numbersLayer = new Container();
  private particles: Particle[] = [];
  private rings: Ring[] = [];
  private boltList: Bolt[] = [];
  private numbers: Num[] = [];
  private freeNumbers: BitmapText[] = [];
  private shake = 0;
  private hurtFlash = 0;
  private readonly hurtOverlay = new Graphics();
  private camX = 0;
  private camY = 0;
  private walk = 0;
  private time = 0;
  private w = 1;
  private h = 1;
  private zoom = 1;

  constructor(tex: Textures) {
    this.tex = tex;
    BitmapFont.install({
      name: 'dmg',
      chars: '0123456789',
      resolution: 2,
      style: { fontFamily: FONT, fontSize: 30, fontWeight: '900', fill: 0xffffff, stroke: { color: C.ink, width: 6, join: 'round' } },
    });
    this.root.eventMode = 'none';
    this.root.addChild(this.world, this.hurtOverlay);
    this.world.addChild(this.drawGround());
    this.decals = new SpriteBank(this.world);
    this.pickups = new SpriteBank(this.world);
    this.enemies = new SpriteBank(this.world);
    this.player = new SpriteBank(this.world);
    this.bullets = new SpriteBank(this.world);
    this.fx = new SpriteBank(this.world);
    this.world.addChild(this.bolts, this.numbersLayer);
  }

  private drawGround(): Container {
    const c = new Container();
    const sea = new Graphics();
    sea.circle(0, 0, R + 1500).fill(C.seaDeep);
    // 等深線
    for (let i = 5; i >= 1; i--) {
      const pts: number[] = [];
      for (let a = 0; a < 96; a++) {
        const t = (a / 96) * Math.PI * 2;
        const rr = R + 26 + i * 62 + Math.sin(t * 5 + i) * 9 * i + Math.sin(t * 3 - i * 2) * 7 * i;
        pts.push(Math.cos(t) * rr, Math.sin(t) * rr);
      }
      sea.poly(pts).fill({ color: C.sea, alpha: 0.28 }).stroke({ width: 1.5, color: C.foam, alpha: 0.22 });
    }
    sea.circle(0, 0, R + 20).fill({ color: C.foam, alpha: 0.55 });
    // 大圓用多邊形畫：內建 circle 的三角化在 y=0 會露出一條細縫
    const rim: number[] = [];
    for (let i = 0; i < 160; i++) rim.push(Math.cos((i / 80) * Math.PI) * (R + 8), Math.sin((i / 80) * Math.PI) * (R + 8));
    sea.poly(rim).fill(C.salt).stroke({ width: 5, color: C.ink });

    // 鹽灘上的龜裂與海圖標線；用固定公式產生，每次開場都一樣
    const g = new Graphics();
    let s = 7;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 110; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * (R - 70);
      let x = Math.cos(a) * d;
      let y = Math.sin(a) * d;
      let dir = r() * Math.PI * 2;
      g.moveTo(x, y);
      for (let k = 0; k < 3; k++) {
        dir += (r() - 0.5) * 1.6;
        x += Math.cos(dir) * (14 + r() * 26);
        y += Math.sin(dir) * (14 + r() * 26);
        g.lineTo(x, y);
      }
    }
    g.stroke({ width: 2, color: C.saltLine, alpha: 0.8, cap: 'round', join: 'round' });
    for (const rr of [150, 430, 700]) g.beginPath().circle(0, 0, rr).stroke({ width: 1.5, color: C.saltLine, alpha: 0.75 });
    g.beginPath();
    for (let i = 0; i < 72; i++) {
      const t = (i / 72) * Math.PI * 2;
      const len = i % 6 === 0 ? 26 : 12;
      g.moveTo(Math.cos(t) * (R - 8), Math.sin(t) * (R - 8)).lineTo(Math.cos(t) * (R - 8 - len), Math.sin(t) * (R - 8 - len));
    }
    g.stroke({ width: 2, color: C.inkSoft, alpha: 0.5 });
    // 中央羅盤花
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * Math.PI * 2;
      const len = i % 2 ? 80 : 128;
      const n = t + Math.PI / 2;
      g.poly([Math.cos(t) * len, Math.sin(t) * len, Math.cos(n) * 13, Math.sin(n) * 13, 0, 0]).fill({ color: C.saltLine, alpha: 0.95 });
      g.poly([Math.cos(t) * len, Math.sin(t) * len, -Math.cos(n) * 13, -Math.sin(n) * 13, 0, 0]).fill({ color: C.paper, alpha: 0.95 });
    }
    c.addChild(sea, g);
    return c;
  }

  resize(w: number, h: number): void {
    this.w = w;
    this.h = h;
    this.zoom = Math.min(1.5, Math.max(0.72, Math.sqrt(w * h) / 930));
    this.hurtOverlay.clear();
    // 幾層同心外框疊出往內漸淡的邊緣
    for (let i = 0; i < 6; i++) {
      this.hurtOverlay.rect(i * 6, i * 6, w - i * 12, h - i * 12).stroke({ width: 6, color: C.lamp, alpha: 1 - i / 6, alignment: 1 });
    }
    this.hurtOverlay.alpha = 0;
  }

  /** 換波或重開時清掉殘留特效。 */
  reset(world: World): void {
    this.particles = [];
    this.rings = [];
    this.boltList = [];
    for (const n of this.numbers) this.recycle(n.text);
    this.numbers = [];
    this.shake = this.hurtFlash = 0;
    this.camX = world.player.x;
    this.camY = world.player.y;
  }

  private recycle(t: BitmapText): void {
    t.visible = false;
    this.freeNumbers.push(t);
  }

  private burst(x: number, y: number, n: number, color: number, speed: number, size: number): void {
    for (let i = 0; i < n && this.particles.length < MAX_PARTICLES; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.9);
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.25 + Math.random() * 0.35, size: size * (0.5 + Math.random() * 0.8), color });
    }
  }

  private ring(x: number, y: number, r: number, color: number, life = 0.35, fill = false): void {
    this.rings.push({ x, y, r, t: 0, life, color, fill });
  }

  consume(events: readonly Fx[], world: World): void {
    for (const e of events) {
      switch (e.t) {
        case 'hit': {
          if (this.numbers.length >= MAX_NUMBERS) break;
          let text = this.freeNumbers.pop();
          if (!text) {
            text = new BitmapText({ text: '', style: { fontFamily: 'dmg', fontSize: 30 } });
            text.anchor.set(0.5);
            this.numbersLayer.addChild(text);
          }
          text.text = String(e.v);
          text.tint = e.crit ? C.lampHot : 0xffffff;
          text.scale.set(e.crit ? 0.95 : 0.6);
          text.position.set(e.x + (Math.random() - 0.5) * 18, e.y - 4);
          text.visible = true;
          this.numbers.push({ text, t: 0, vx: (Math.random() - 0.5) * 40 });
          break;
        }
        case 'die':
          this.burst(e.x, e.y, e.id === 'bell' ? 80 : 9, C.ink, e.id === 'bell' ? 520 : 210, e.id === 'bell' ? 13 : 7);
          if (e.id === 'bell') this.shake = 1;
          break;
        case 'boom':
          this.ring(e.x, e.y, e.r, C.lampHot, 0.28, true);
          this.ring(e.x, e.y, e.r, C.lamp, 0.35);
          this.burst(e.x, e.y, 10, C.lamp, 260, 6);
          break;
        case 'arc':
          this.boltList.push({ pts: e.pts, t: 0 });
          break;
        case 'pulse':
          this.ring(e.x, e.y, e.r, C.oil, 0.3);
          break;
        case 'flare':
          this.ring(e.x, e.y, e.r, 0xfff0c4, 0.35, true);
          this.ring(e.x, e.y, e.r, C.lamp, 0.45);
          break;
        case 'mend':
          this.ring(e.x, e.y, e.r, 0x3c8fb0, 0.6);
          break;
        case 'slam':
          this.ring(e.x, e.y, e.r * 1.1, C.ink, 0.45);
          this.burst(e.x, e.y, 26, C.inkSoft, 380, 9);
          this.shake = 1;
          break;
        case 'hurt':
          this.shake = Math.max(this.shake, 0.55);
          this.hurtFlash = 1;
          break;
        case 'revive':
          this.ring(world.player.x, world.player.y, 260, C.lamp, 0.8, true);
          break;
        case 'level':
          this.ring(world.player.x, world.player.y, 80, 0x3fc4b4, 0.5);
          break;
      }
    }
  }

  update(world: World, character: CharacterId, dt: number): void {
    this.time += dt;
    const p = world.player;
    const { w, h, zoom, tex } = this;

    // 鏡頭：平滑跟隨，震動可由系統「減少動態效果」關掉
    const k = 1 - Math.exp(-9 * dt);
    this.camX += (p.x - this.camX) * k;
    this.camY += (p.y - this.camY) * k;
    this.shake = Math.max(0, this.shake - dt * 3);
    const amp = reducedMotion.matches ? 0 : this.shake * this.shake * 11;
    this.world.scale.set(zoom);
    this.world.position.set(
      w / 2 - this.camX * zoom + (Math.random() - 0.5) * amp,
      h / 2 - this.camY * zoom + (Math.random() - 0.5) * amp,
    );
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 3.2);
    this.hurtOverlay.alpha = this.hurtFlash * 0.75;

    const hw = w / 2 / zoom + 40;
    const hh = h / 2 / zoom + 40;
    const seen = (x: number, y: number, r = 0) => Math.abs(x - this.camX) < hw + r && Math.abs(y - this.camY) < hh + r;

    // ---- 地面預告 ----
    this.decals.begin();
    for (const m of world.marks.active) {
      const s = (0.75 + Math.sin(m.t * 14) * 0.12) * (m.id === 'bell' ? 3.4 : 1);
      if (seen(m.x, m.y, 60)) this.decals.next(tex.ripple, m.x, m.y, 0, s);
    }
    const boss = world.boss;
    if (boss && (boss.state === 2 || boss.state === 3)) {
      const r = BEHAVIOR.boss.slamRadius / 100;
      const prog = boss.state === 3 ? 1 : 1 - Math.max(0, boss.t) / BEHAVIOR.boss.slamWindup;
      this.decals.next(tex.disc, boss.tx, boss.ty, 0, r, r, 0.18, C.lamp);
      this.decals.next(tex.disc, boss.tx, boss.ty, 0, r * prog, r * prog, 0.3, C.lamp);
      this.decals.next(tex.ring, boss.tx, boss.ty, 0, r, r, 0.9, C.lamp);
    }
    for (const e of world.enemies.active) {
      if (e.def.behavior === 'dash' && e.state === 1) {
        const len = BEHAVIOR.dash.dashSpeed * BEHAVIOR.dash.dashTime;
        this.decals.next(tex.lane, e.x + (Math.cos(e.angle) * len) / 2, e.y + (Math.sin(e.angle) * len) / 2, e.angle, len / 218, 1, 0.55, C.lamp);
      }
    }
    if (world.isAnchored()) this.decals.next(tex.ring, p.x, p.y + 14, 0, 0.34, 0.2, 0.8, C.light);
    this.decals.end();

    // ---- 掉落物 ----
    this.pickups.begin();
    for (const q of world.pickups.active) {
      if (!seen(q.x, q.y)) continue;
      const bob = Math.sin(this.time * 4 + q.x) * 1.5;
      this.pickups.next(q.oil ? tex.oil : tex.light, q.x, q.y + bob, 0, Math.min(1.7, 0.9 + q.value * 0.05));
    }
    this.pickups.end();

    // ---- 敵人 ----
    this.enemies.begin();
    for (const e of world.enemies.active) {
      if (!seen(e.x, e.y, e.r)) continue;
      const t = (e.flash > 0 ? tex.enemiesFlash : tex.enemies)[e.id];
      const wob = Math.sin(this.time * 9 + e.phase * 3) * 0.07;
      const tint = e.slow > 0 && world.run.stats.slow > 0 ? 0xa9d8ff : 0xffffff;
      if (e.id === 'dart') {
        const wind = e.state === 1 ? 0.18 : e.state === 2 ? -0.15 : 0;
        this.enemies.next(t, e.x, e.y, e.angle, 1 - wind, 1 + wind, 1, tint);
      } else if (e.id === 'bell') {
        const lift = e.state === 3 ? 26 : 0;
        const squash = e.state === 2 ? 0.07 : 0;
        this.enemies.next(t, e.x, e.y - lift, Math.sin(this.time * 2) * 0.05, 1 + squash, 1 - squash, 1, world.enraged && e.flash <= 0 ? 0xffb0a0 : tint);
      } else {
        const swell = e.stashOil + e.stashXp > 0 ? 1.15 : 1;
        this.enemies.next(t, e.x, e.y, 0, (1 + wob) * swell, (1 - wob) * swell, 1, tint);
      }
    }
    this.enemies.end();

    // ---- 玩家與武器 ----
    this.player.begin();
    this.walk += dt * (p.moving ? 13 : 0);
    const alpha = p.inv > 0 && world.time > 1 ? 0.55 + Math.sin(this.time * 40) * 0.3 : 1;
    this.drawWeapons(world, true);
    this.player.next(tex.keepers[character], p.x, p.y - Math.abs(Math.sin(this.walk)) * 4, p.moving ? Math.sin(this.walk) * 0.07 : 0, p.dirX * 1.05, 1.05, alpha);
    this.drawWeapons(world, false);
    this.player.end();

    // ---- 子彈 ----
    this.bullets.begin();
    for (const b of world.bullets.active) {
      if (!seen(b.x, b.y)) continue;
      const a = Math.atan2(b.vy, b.vx);
      if (b.kind === 'lob') {
        const prog = b.t / b.life;
        const height = Math.sin(prog * Math.PI) * 70;
        this.bullets.next(tex.ripple, b.x, b.y, 0, 0.4, 0.4, 0.6);
        this.bullets.next(tex.weapons.jar, b.x, b.y - height, b.t * 12, 0.85);
      } else if (b.kind === 'return') this.bullets.next(tex.weapons.paddle, b.x, b.y, b.t * 22, 1.15);
      else if (b.weapon === 'harpoon') this.bullets.next(tex.weapons.harpoon, b.x, b.y, a, 1.25);
      else if (b.weapon === 'salt') this.bullets.next(tex.bulletSalt, b.x, b.y, a, 1);
      else this.bullets.next(tex.bulletSpark, b.x, b.y, a, 1);
    }
    for (const b of world.enemyBullets.active) {
      if (seen(b.x, b.y)) this.bullets.next(tex.enemyBullet, b.x, b.y, 0, 1 + Math.sin(this.time * 14 + b.t) * 0.08);
    }
    this.bullets.end();

    this.updateFx(dt);
  }

  /** 位置比角色高的武器畫在身後，才不會遮住臉。 */
  private drawWeapons(world: World, behind: boolean): void {
    for (const v of world.weapons) {
      if (v.y < world.player.y - 4 !== behind) continue;
      // 指向左側時上下翻轉，武器才不會倒著拿
      const flip = Math.cos(v.angle) < 0 ? -1 : 1;
      const kick = v.kick * 7;
      const s = 0.82 + v.level * 0.06;
      this.player.next(this.tex.weapons[v.id], v.x - Math.cos(v.angle) * kick, v.y - Math.sin(v.angle) * kick, v.angle, s, s * flip);
    }
  }

  private updateFx(dt: number): void {
    const { tex } = this;
    this.fx.begin();
    this.rings = this.rings.filter((r) => (r.t += dt) < r.life);
    for (const r of this.rings) {
      const q = r.t / r.life;
      const s = (r.r / 100) * (0.35 + 0.65 * (1 - (1 - q) ** 3));
      this.fx.next(r.fill ? tex.disc : tex.ring, r.x, r.y, 0, s, s, (1 - q) * (r.fill ? 0.5 : 0.95), r.color);
    }
    this.particles = this.particles.filter((q) => (q.t += dt) < q.life);
    const damp = Math.exp(-4 * dt);
    for (const q of this.particles) {
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vx *= damp;
      q.vy *= damp;
      this.fx.next(tex.dot, q.x, q.y, 0, (q.size / 8) * (1 - q.t / q.life), undefined, 0.9, q.color);
    }
    this.fx.end();

    this.numbers = this.numbers.filter((n) => {
      n.t += dt;
      n.text.x += n.vx * dt;
      n.text.y -= 55 * dt * (1 - n.t);
      n.text.alpha = Math.min(1, (0.6 - n.t) * 4);
      if (n.t < 0.6) return true;
      this.recycle(n.text);
      return false;
    });

    this.boltList = this.boltList.filter((b) => (b.t += dt) < 0.16);
    this.bolts.clear();
    for (const b of this.boltList) {
      for (const [width, color] of [[7, C.light], [3, C.white]] as const) {
        this.bolts.moveTo(b.pts[0]!, b.pts[1]!);
        for (let i = 2; i < b.pts.length; i += 2) {
          const x0 = b.pts[i - 2]!;
          const y0 = b.pts[i - 1]!;
          const x1 = b.pts[i]!;
          const y1 = b.pts[i + 1]!;
          // 固定的鋸齒偏移，兩層描邊才會重疊在一起
          const nx = -(y1 - y0) * 0.14;
          const ny = (x1 - x0) * 0.14;
          this.bolts.lineTo(x0 + (x1 - x0) * 0.35 + nx, y0 + (y1 - y0) * 0.35 + ny);
          this.bolts.lineTo(x0 + (x1 - x0) * 0.65 - nx, y0 + (y1 - y0) * 0.65 - ny);
          this.bolts.lineTo(x1, y1);
        }
        this.bolts.stroke({ width, color, alpha: 1 - b.t / 0.16, join: 'round' });
      }
    }
  }
}

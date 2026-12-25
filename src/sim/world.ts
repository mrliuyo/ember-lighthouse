import { Grid } from '../core/grid.ts';
import { Pool } from '../core/pool.ts';
import { pick, rand, range, weighted } from '../core/rng.ts';
import { characterDef, PASSIVES, type Passive } from '../data/characters.ts';
import { CONFIG } from '../data/config.ts';
import { BEHAVIOR, ENEMIES, ENEMY_BULLET_RADIUS, type EnemyDef, type EnemyId } from '../data/enemies.ts';
import { SCALING, WAVES, type WaveDef } from '../data/waves.ts';
import { weaponDef, type WeaponDef, type WeaponId } from '../data/weapons.ts';
import type { Run } from './run.ts';

const TAU = Math.PI * 2;
const R = CONFIG.arenaRadius;

export interface Enemy {
  active: boolean;
  uid: number;
  id: EnemyId;
  def: EnemyDef;
  x: number;
  y: number;
  /** 擊退速度 */
  kx: number;
  ky: number;
  hp: number;
  maxHp: number;
  r: number;
  angle: number;
  state: number;
  t: number;
  /** 行為用的次要計數器 */
  n: number;
  tx: number;
  ty: number;
  flash: number;
  slow: number;
  stashOil: number;
  stashXp: number;
  phase: number;
}

export interface Bullet {
  active: boolean;
  weapon: WeaponId;
  kind: 'shot' | 'lob' | 'return';
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 起點，供拋物線計算 */
  ox: number;
  oy: number;
  t: number;
  life: number;
  damage: number;
  crit: number;
  pierce: number;
  knock: number;
  r: number;
  returning: boolean;
  refracted: boolean;
  /** 已命中的敵人 uid，避免同一發重複傷害 */
  hit: number[];
}

export interface EnemyBullet { active: boolean; x: number; y: number; vx: number; vy: number; damage: number; t: number }
export interface Pickup { active: boolean; oil: boolean; value: number; x: number; y: number; vx: number; vy: number; t: number; pulled: boolean }
export interface SpawnMark { active: boolean; id: EnemyId; x: number; y: number; t: number }
export interface WeaponView { id: WeaponId; level: number; cd: number; x: number; y: number; angle: number; kick: number }

/** 模擬層發給畫面與音效的事件，每影格由外部清空。 */
export type Fx =
  | { t: 'hit'; x: number; y: number; v: number; crit: boolean }
  | { t: 'die'; x: number; y: number; id: EnemyId }
  | { t: 'shoot'; w: WeaponId }
  | { t: 'boom'; x: number; y: number; r: number }
  | { t: 'arc'; pts: number[] }
  | { t: 'pulse'; x: number; y: number; r: number }
  | { t: 'flare'; x: number; y: number; r: number }
  | { t: 'mend'; x: number; y: number; r: number }
  | { t: 'hurt'; v: number }
  | { t: 'pickup'; oil: boolean }
  | { t: 'level' }
  | { t: 'spit' }
  | { t: 'dash' }
  | { t: 'toll' }
  | { t: 'slam'; x: number; y: number; r: number }
  | { t: 'enrage' }
  | { t: 'revive' };

export type Outcome = 'running' | 'cleared' | 'dead' | 'won';

let nextUid = 1;

/** 純邏輯的戰鬥世界：不碰 Pixi、不碰 DOM，可以直接在 Node 裡跑。 */
export class World {
  readonly run: Run;
  readonly passive: Passive;
  readonly player = { x: 0, y: 0, hp: 1, inv: 0, still: 0, moving: false, dirX: 1, r: CONFIG.player.radius };
  readonly enemies = new Pool<Enemy>(() => ({
    active: false, uid: 0, id: 'foam', def: ENEMIES.foam, x: 0, y: 0, kx: 0, ky: 0, hp: 0, maxHp: 0, r: 0, angle: 0,
    state: 0, t: 0, n: 0, tx: 0, ty: 0, flash: 0, slow: 0, stashOil: 0, stashXp: 0, phase: 0,
  }), 128);
  readonly bullets = new Pool<Bullet>(() => ({
    active: false, weapon: 'spark', kind: 'shot', x: 0, y: 0, vx: 0, vy: 0, ox: 0, oy: 0, t: 0, life: 0, damage: 0,
    crit: 0, pierce: 0, knock: 0, r: 0, returning: false, refracted: false, hit: [],
  }), 128);
  readonly enemyBullets = new Pool<EnemyBullet>(() => ({ active: false, x: 0, y: 0, vx: 0, vy: 0, damage: 0, t: 0 }), 96);
  readonly pickups = new Pool<Pickup>(() => ({ active: false, oil: false, value: 0, x: 0, y: 0, vx: 0, vy: 0, t: 0, pulled: false }), 128);
  readonly marks = new Pool<SpawnMark>(() => ({ active: false, id: 'foam', x: 0, y: 0, t: 0 }), 64);

  weapons: WeaponView[] = [];
  events: Fx[] = [];
  wave: WaveDef = WAVES[0]!;
  timeLeft = 0;
  clearing = 0;
  outcome: Outcome = 'running';
  boss: Enemy | null = null;
  enraged = false;
  time = 0;
  /** 開發用：不會扣血 */
  god = false;

  private spawnT = 0;
  private flareCd = 0;
  private healBudget = 0;
  private readonly grid = new Grid<Enemy>(R + 40, 80);
  private readonly near: Enemy[] = [];
  private readonly area: Enemy[] = [];

  constructor(run: Run) {
    this.run = run;
    this.passive = characterDef(run.character).passive;
    this.startWave();
  }

  startWave(): void {
    this.enemies.clear();
    this.bullets.clear();
    this.enemyBullets.clear();
    this.pickups.clear();
    this.marks.clear();
    this.wave = WAVES[this.run.wave - 1]!;
    this.timeLeft = this.wave.duration;
    this.clearing = 0;
    this.spawnT = 0.4;
    this.outcome = 'running';
    this.boss = null;
    this.enraged = false;
    this.flareCd = 0;
    Object.assign(this.player, { x: 0, y: 0, hp: this.run.stats.maxHp, inv: 1, still: 0, moving: false });
    this.weapons = this.run.weapons.map((w, i) => ({
      id: w.id, level: w.level, cd: 0.25 + i * 0.12, x: 0, y: 0, angle: 0, kick: 0,
    }));
    if (this.wave.boss) this.mark(this.wave.boss, 0, -330);
  }

  /** 選完能力後呼叫：上限增加多少就補多少血。 */
  applyMaxHpChange(oldMax: number): void {
    const now = this.run.stats.maxHp;
    this.player.hp = Math.min(now, this.player.hp + Math.max(0, now - oldMax));
  }

  isAnchored(): boolean {
    return this.passive === 'anchor' && this.player.still >= PASSIVES.anchor.delay;
  }

  /** ix, iy 為輸入方向，長度 0~1。 */
  step(dt: number, ix: number, iy: number): void {
    if (this.outcome !== 'running') return;
    this.time += dt;
    this.run.time += dt;
    this.movePlayer(dt, ix, iy);
    if (this.clearing > 0) {
      this.clearing -= dt;
      this.updatePickups(dt);
      this.pickups.sweep();
      if (this.clearing <= 0) this.finishClearing();
      return;
    }
    this.updateSpawns(dt);
    this.updateEnemies(dt);
    this.enemies.sweep();
    this.grid.rebuild(this.enemies.active);
    this.updateWeapons(dt);
    this.updateBullets(dt);
    this.updateEnemyBullets(dt);
    this.updatePickups(dt);
    this.enemies.sweep();
    this.bullets.sweep();
    this.enemyBullets.sweep();
    this.pickups.sweep();
    this.marks.sweep();
    this.updateClock(dt);
  }

  private updateClock(dt: number): void {
    if (this.outcome !== 'running') return;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.wave.boss) {
      if (this.boss && !this.boss.active) {
        this.boss = null;
        this.beginClearing();
      } else if (this.timeLeft === 0 && !this.enraged) {
        this.enraged = true;
        this.events.push({ t: 'enrage' });
      }
    } else if (this.timeLeft === 0) {
      this.beginClearing();
    }
  }

  private beginClearing(): void {
    for (const e of this.enemies.active) this.events.push({ t: 'die', x: e.x, y: e.y, id: e.id });
    this.enemies.clear();
    this.bullets.clear();
    this.enemyBullets.clear();
    this.marks.clear();
    for (const p of this.pickups.active) p.pulled = true;
    this.clearing = CONFIG.clearingTime;
  }

  private finishClearing(): void {
    for (const p of this.pickups.active) this.collect(p);
    this.pickups.sweep();
    this.outcome = this.wave.boss ? 'won' : 'cleared';
  }

  // ---- 玩家 ----
  private movePlayer(dt: number, ix: number, iy: number): void {
    const p = this.player;
    const s = this.run.stats;
    const len = Math.hypot(ix, iy);
    p.moving = len > 0.08;
    if (p.moving) {
      const k = (CONFIG.player.speed * (1 + s.speed) * dt) / Math.max(1, len);
      p.x += ix * k;
      p.y += iy * k;
      if (Math.abs(ix) > 0.05) p.dirX = Math.sign(ix);
      p.still = 0;
      this.clampToArena(p, p.r);
    } else {
      p.still += dt;
    }
    p.inv = Math.max(0, p.inv - dt);
    this.flareCd = Math.max(0, this.flareCd - dt);
    this.healBudget = Math.min(1, this.healBudget + CONFIG.player.lifestealCapPerSecond * dt);
    p.hp = Math.min(s.maxHp, p.hp + s.regen * dt);
  }

  private clampToArena(o: { x: number; y: number }, r: number): boolean {
    const d = Math.hypot(o.x, o.y);
    const max = R - r;
    if (d <= max) return false;
    o.x *= max / d;
    o.y *= max / d;
    return true;
  }

  private hurtPlayer(raw: number): void {
    const p = this.player;
    if (p.inv > 0 || this.outcome !== 'running') return;
    const armor = this.run.stats.armor + (this.isAnchored() ? PASSIVES.anchor.armor : 0);
    const k = CONFIG.player.armorK;
    // 負護甲會放大傷害；分母保底避免除以 0
    const v = Math.max(1, Math.round((raw * k) / Math.max(k / 2, k + armor)));
    p.inv = CONFIG.player.invulnerable;
    this.events.push({ t: 'hurt', v });
    if (!this.god) p.hp -= v;
    if (this.passive === 'flare' && this.flareCd <= 0) {
      const f = PASSIVES.flare;
      this.flareCd = f.cooldown;
      this.events.push({ t: 'flare', x: p.x, y: p.y, r: f.radius });
      this.damageArea(p.x, p.y, f.radius, f.damage + f.damagePerWave * (this.run.wave - 1), f.knock, 0);
    }
    if (p.hp > 0) return;
    if (this.run.stats.revive > this.run.revivesUsed) {
      this.run.revivesUsed++;
      p.hp = this.run.stats.maxHp * CONFIG.player.reviveHpRatio;
      p.inv = 2;
      this.events.push({ t: 'revive' });
      this.damageArea(p.x, p.y, 260, 40, 500, 0);
    } else {
      p.hp = 0;
      this.outcome = 'dead';
    }
  }

  // ---- 生成 ----
  private updateSpawns(dt: number): void {
    const w = this.wave;
    this.spawnT -= dt;
    const alive = this.enemies.active.length + this.marks.active.length;
    if (this.spawnT <= 0 && this.timeLeft > 1.5 && alive < w.maxAlive) {
      const progress = 1 - this.timeLeft / w.duration;
      this.spawnT = w.interval * (1 - 0.35 * progress);
      const ids = Object.keys(w.mix) as EnemyId[];
      let id = weighted(ids, (k) => w.mix[k]!);
      const cap = (ENEMIES[id] as EnemyDef).maxAlive;
      if (cap && this.enemies.active.filter((e) => e.id === id).length >= cap) id = 'foam';
      // 同一群從同一片水漬冒出來；特殊敵人不成群
      const [cx, cy] = this.spawnPoint();
      const solo = id === 'crab' || id === 'conch';
      const n = solo ? 1 : id === 'brood' || id === 'dart' ? Math.ceil(w.group / 2) : w.group;
      for (let i = 0; i < n; i++) this.mark(id, cx + range(-70, 70), cy + range(-70, 70));
      if (solo) for (let i = 1; i < w.group; i++) this.mark('foam', cx + range(-90, 90), cy + range(-90, 90));
    }
    for (const m of this.marks.active) {
      m.t -= dt;
      if (m.t > 0) continue;
      m.active = false;
      this.spawnEnemy(m.id, m.x, m.y);
    }
  }

  private spawnPoint(): [number, number] {
    const p = this.player;
    for (let i = 0; i < 12; i++) {
      const a = rand() * TAU;
      const d = range(CONFIG.spawn.minDistance, 480);
      const x = p.x + Math.cos(a) * d;
      const y = p.y + Math.sin(a) * d;
      if (Math.hypot(x, y) < R - 60) return [x, y];
    }
    // 貼邊時退而求其次：往場地中心方向生成
    const d = Math.hypot(p.x, p.y) || 1;
    return [p.x - (p.x / d) * 330, p.y - (p.y / d) * 330];
  }

  mark(id: EnemyId, x: number, y: number): void {
    const m = this.marks.spawn();
    m.id = id;
    m.x = x;
    m.y = y;
    m.t = CONFIG.spawn.telegraph * (id === 'bell' ? 1.8 : range(0.9, 1.25));
    this.clampToArena(m, 30);
  }

  spawnEnemy(id: EnemyId, x: number, y: number): Enemy {
    const def: EnemyDef = ENEMIES[id];
    const n = this.run.wave - 1;
    const e = this.enemies.spawn();
    e.uid = nextUid++;
    e.id = id;
    e.def = def;
    e.x = x;
    e.y = y;
    e.kx = e.ky = 0;
    const isBoss = def.behavior === 'boss';
    e.maxHp = e.hp = isBoss ? def.hp : def.hp * (1 + n * SCALING.hpLinear + n * n * SCALING.hpQuad);
    e.r = def.radius;
    e.angle = 0;
    e.state = 0;
    e.t = range(0.4, 1.4);
    e.n = 0;
    e.tx = x;
    e.ty = y;
    e.flash = e.slow = e.stashOil = e.stashXp = 0;
    e.phase = rand() * TAU;
    if (isBoss) this.boss = e;
    return e;
  }

  // ---- 敵人 ----
  private updateEnemies(dt: number): void {
    const p = this.player;
    const scale = 1 + (this.run.wave - 1) * SCALING.speedPerWave;
    const dmgScale = 1 + (this.run.wave - 1) * SCALING.damagePerWave;
    const list = this.enemies.active;
    for (let i = 0; i < list.length; i++) {
      const e = list[i]!;
      if (!e.active) continue;
      e.flash = Math.max(0, e.flash - dt);
      e.slow = Math.max(0, e.slow - dt);
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const slow = e.slow > 0 ? 1 - this.run.stats.slow : 1;
      const speed = e.def.speed * scale * slow;
      let mx = 0;
      let my = 0;

      switch (e.def.behavior) {
        case 'chase':
        case 'split': {
          // 微幅蛇行，避免整群疊成一直線
          const w = Math.sin(this.time * 2.2 + e.phase) * 0.35;
          mx = (dx / dist - (dy / dist) * w) * speed;
          my = (dy / dist + (dx / dist) * w) * speed;
          break;
        }
        case 'dash': {
          const b = BEHAVIOR.dash;
          e.t -= dt;
          if (e.state === 0) {
            mx = (dx / dist) * speed;
            my = (dy / dist) * speed;
            e.angle = Math.atan2(dy, dx);
            if (dist < b.triggerRange && e.t <= 0) {
              e.state = 1;
              e.t = b.windup;
            }
          } else if (e.state === 1) {
            if (e.t <= 0) {
              e.state = 2;
              e.t = b.dashTime;
              this.events.push({ t: 'dash' });
            }
          } else if (e.state === 2) {
            mx = Math.cos(e.angle) * b.dashSpeed * slow;
            my = Math.sin(e.angle) * b.dashSpeed * slow;
            if (e.t <= 0) {
              e.state = 3;
              e.t = b.rest;
            }
          } else if (e.t <= 0) {
            e.state = 0;
            e.t = 0.3;
          }
          break;
        }
        case 'spit': {
          const b = BEHAVIOR.spit;
          const dir = dist > b.keepDistance + 40 ? 1 : dist < b.keepDistance - 60 ? -1 : 0;
          const side = Math.sin(e.phase) > 0 ? 0.6 : -0.6;
          mx = (dx / dist) * dir * speed - (dir === 0 ? (dy / dist) * side * speed : 0);
          my = (dy / dist) * dir * speed + (dir === 0 ? (dx / dist) * side * speed : 0);
          e.t -= dt;
          if (e.t <= 0 && dist < b.keepDistance + 160) {
            e.t = b.cooldown * range(0.9, 1.2);
            const a = Math.atan2(dy, dx);
            const n = this.run.wave >= b.tripleFromWave ? 1 : 0;
            for (let k = -n; k <= n; k++) this.enemyShoot(e.x, e.y, a + k * 0.24, b.bulletSpeed, e.def.damage * dmgScale);
            this.events.push({ t: 'spit' });
          }
          break;
        }
        case 'mend': {
          const b = BEHAVIOR.mend;
          const dir = dist > b.keepDistance + 40 ? 1 : dist < b.keepDistance - 40 ? -1 : 0;
          mx = (dx / dist) * dir * speed;
          my = (dy / dist) * dir * speed;
          e.t -= dt;
          if (e.t <= 0) {
            e.t = b.cooldown;
            let healed = false;
            for (const o of list) {
              if (!o.active || o === e || o.hp >= o.maxHp || o.def.behavior === 'boss') continue;
              if (Math.hypot(o.x - e.x, o.y - e.y) > b.radius) continue;
              o.hp = Math.min(o.maxHp, o.hp + o.maxHp * b.healRatio);
              healed = true;
            }
            if (healed) this.events.push({ t: 'mend', x: e.x, y: e.y, r: b.radius });
          }
          break;
        }
        case 'thief':
          [mx, my] = this.thiefMove(e, dt, dx, dy, dist, speed);
          break;
        case 'boss':
          [mx, my] = this.bossMove(e, dt, dx, dy, dist, speed, dmgScale);
          break;
      }

      // 同伴互斥（查上一步的網格即可，誤差一格步長無感）
      if (e.def.behavior !== 'boss') {
        const near = this.grid.query(e.x, e.y, e.r + 14, this.near);
        for (const o of near) {
          if (o === e || !o.active || o.def.behavior === 'boss') continue;
          const ox = e.x - o.x;
          const oy = e.y - o.y;
          const min = (e.r + o.r) * 0.9;
          const d2 = ox * ox + oy * oy;
          if (d2 >= min * min || d2 === 0) continue;
          const d = Math.sqrt(d2);
          const push = ((min - d) / min) * 130;
          mx += (ox / d) * push;
          my += (oy / d) * push;
        }
      }

      e.x += (mx + e.kx) * dt;
      e.y += (my + e.ky) * dt;
      const damp = Math.exp(-7 * dt);
      e.kx *= damp;
      e.ky *= damp;
      if (this.clampToArena(e, e.r) && e.state === 2 && e.def.behavior === 'dash') e.t = 0;
      if (e.def.behavior !== 'dash' && e.def.behavior !== 'boss') e.angle = Math.atan2(my, mx);

      // 首領起跳時在空中，不造成接觸傷害
      const airborne = e.def.behavior === 'boss' && e.state === 3;
      if (!airborne && Math.hypot(p.x - e.x, p.y - e.y) < e.r * 0.85 + p.r) this.hurtPlayer(e.def.damage * dmgScale);
      if (this.outcome !== 'running') return;
    }
  }

  private thiefMove(e: Enemy, dt: number, dx: number, dy: number, dist: number, speed: number): [number, number] {
    const b = BEHAVIOR.thief;
    e.t -= dt;
    if (e.t <= 0) {
      // 每 0.4 秒重新找最近的掉落物，不必每步都掃
      e.t = 0.4;
      let best = Infinity;
      e.state = 0;
      if (e.stashOil + e.stashXp < b.maxStash) {
        for (const q of this.pickups.active) {
          if (!q.active || q.pulled) continue;
          const d = (q.x - e.x) ** 2 + (q.y - e.y) ** 2;
          if (d >= best) continue;
          best = d;
          e.tx = q.x;
          e.ty = q.y;
          e.state = 1;
        }
      }
    }
    for (const q of this.pickups.active) {
      if (!q.active || q.pulled || e.stashOil + e.stashXp >= b.maxStash) continue;
      if ((q.x - e.x) ** 2 + (q.y - e.y) ** 2 > (e.r + 8) ** 2) continue;
      if (q.oil) e.stashOil += q.value;
      else e.stashXp += q.value;
      q.active = false;
      e.t = 0;
    }
    if (dist < b.fleeRange) {
      // 逃跑時加一點切線方向，才不會卡死在場邊
      return [(-dx / dist - (dy / dist) * 0.6) * speed, (-dy / dist + (dx / dist) * 0.6) * speed];
    }
    if (e.state === 1) {
      const tx = e.tx - e.x;
      const ty = e.ty - e.y;
      const d = Math.hypot(tx, ty) || 1;
      return [(tx / d) * speed, (ty / d) * speed];
    }
    const a = this.time * 0.8 + e.phase;
    return [Math.cos(a) * speed * 0.4, Math.sin(a) * speed * 0.4];
  }

  /**
   * 首領狀態：0 漂移、1 鳴鐘（環狀彈幕）、2 蓄力（預告落點）、3 墜擊、4 召喚。
   * n 記錄招式順序或剩餘彈幕圈數。
   */
  private bossMove(e: Enemy, dt: number, dx: number, dy: number, dist: number, speed: number, dmgScale: number): [number, number] {
    const b = BEHAVIOR.boss;
    const ph = e.hp / e.maxHp < b.phase2 ? 1 : 0;
    const haste = this.enraged ? b.enrage : 1;
    e.t -= dt * haste;
    switch (e.state) {
      case 0:
        if (e.t <= 0) {
          const moves = [1, 2, 4, 2] as const;
          e.state = moves[e.n % moves.length]!;
          e.n++;
          e.phase = 0;
          e.t = e.state === 2 ? b.slamWindup : 0.45;
          e.tx = this.player.x;
          e.ty = this.player.y;
        }
        return [(dx / dist) * speed * haste, (dy / dist) * speed * haste];
      case 1:
        if (e.t <= 0) {
          const n = b.ringBullets[ph]!;
          const off = e.phase * 0.5 * (TAU / n);
          for (let i = 0; i < n; i++) this.enemyShoot(e.x, e.y, off + (i / n) * TAU, b.bulletSpeed, 5 * dmgScale);
          this.events.push({ t: 'toll' });
          e.phase++;
          e.t = b.ringGap;
          if (e.phase >= b.rings[ph]!) this.bossRest(e, ph);
        }
        return [0, 0];
      case 2:
        if (e.t <= 0) {
          e.state = 3;
          e.t = 0.22;
          e.kx = e.ky = 0;
        }
        return [0, 0];
      case 3: {
        if (e.t <= 0) {
          e.x = e.tx;
          e.y = e.ty;
          this.events.push({ t: 'slam', x: e.x, y: e.y, r: b.slamRadius });
          if (Math.hypot(this.player.x - e.x, this.player.y - e.y) < b.slamRadius) this.hurtPlayer(b.slamDamage * dmgScale);
          if (ph === 1) for (let i = 0; i < 12; i++) this.enemyShoot(e.x, e.y, (i / 12) * TAU, b.bulletSpeed * 0.85, 5 * dmgScale);
          this.bossRest(e, ph);
          return [0, 0];
        }
        const k = 1 / (e.t / haste + dt);
        return [(e.tx - e.x) * k, (e.ty - e.y) * k];
      }
      default:
        if (e.t <= 0) {
          for (const id of b.summon) {
            const a = rand() * TAU;
            this.mark(id, e.x + Math.cos(a) * 130, e.y + Math.sin(a) * 130);
          }
          this.events.push({ t: 'toll' });
          this.bossRest(e, ph);
        }
        return [0, 0];
    }
  }

  private bossRest(e: Enemy, ph: number): void {
    e.state = 0;
    e.t = BEHAVIOR.boss.drift[ph]!;
  }

  private enemyShoot(x: number, y: number, a: number, speed: number, damage: number): void {
    const b = this.enemyBullets.spawn();
    b.x = x;
    b.y = y;
    b.vx = Math.cos(a) * speed;
    b.vy = Math.sin(a) * speed;
    b.damage = damage;
    b.t = 0;
  }

  private updateEnemyBullets(dt: number): void {
    const p = this.player;
    for (const b of this.enemyBullets.active) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.t += dt;
      if (b.t > 7 || Math.hypot(b.x, b.y) > R + 30) {
        b.active = false;
      } else if (Math.hypot(b.x - p.x, b.y - p.y) < p.r * 0.8 + ENEMY_BULLET_RADIUS) {
        b.active = false;
        this.hurtPlayer(b.damage);
      }
    }
  }

  // ---- 武器 ----
  private nearest(x: number, y: number, maxDist: number, except: readonly number[] = []): Enemy | null {
    let best: Enemy | null = null;
    let bd = Infinity;
    for (const e of this.enemies.active) {
      if (!e.active || except.includes(e.uid)) continue;
      // 用邊緣距離，大型敵人才不會看起來在射程內卻打不到
      const d = Math.hypot(e.x - x, e.y - y) - e.r;
      if (d < bd && d < maxDist) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  private updateWeapons(dt: number): void {
    const p = this.player;
    const s = this.run.stats;
    const haste = Math.max(0.2, 1 + s.attackSpeed + (this.passive === 'tailwind' && p.moving ? PASSIVES.tailwind.attackSpeed : 0));
    const n = this.weapons.length;
    for (let i = 0; i < n; i++) {
      const w = this.weapons[i]!;
      const def = weaponDef(w.id);
      const lv = w.level - 1;
      const a = (i / n) * TAU - Math.PI / 2 + (n === 1 ? Math.PI / 2 + 0.4 : 0);
      w.x = p.x + Math.cos(a) * 32;
      w.y = p.y + Math.sin(a) * 26;
      w.kick = Math.max(0, w.kick - dt * 6);
      w.cd -= dt * haste;
      const reach = def.range * (1 + s.range);
      const target = this.nearest(p.x, p.y, reach);
      if (!target) {
        w.cd = Math.max(w.cd, 0);
        continue;
      }
      const aim = Math.atan2(target.y - w.y, target.x - w.x);
      w.angle = aim;
      if (w.cd > 0) continue;
      w.cd += def.cooldown[lv]!;
      if (w.cd < 0) w.cd = 0;
      w.kick = 1;
      this.events.push({ t: 'shoot', w: w.id });
      this.fire(w, def, lv, aim, reach, target);
    }
  }

  private fire(w: WeaponView, def: WeaponDef, lv: number, aim: number, reach: number, target: Enemy): void {
    const s = this.run.stats;
    const damage = def.damage[lv]! * Math.max(0.1, 1 + s.damage + (this.isAnchored() ? PASSIVES.anchor.damage : 0));
    const crit = s.crit + def.crit;
    const count = def.count[lv]!;
    if (def.kind === 'pulse') {
      const r = def.radius * (1 + s.range);
      this.events.push({ t: 'pulse', x: this.player.x, y: this.player.y, r });
      this.damageArea(this.player.x, this.player.y, r, damage, def.knock, crit);
      return;
    }
    if (def.kind === 'arc') {
      const pts = [w.x, w.y];
      const seen: number[] = [];
      let cur: Enemy | null = target;
      for (let i = 0; i < count && cur; i++) {
        pts.push(cur.x, cur.y);
        seen.push(cur.uid);
        const { x, y } = cur;
        this.hitEnemy(cur, damage, crit, 0, 0);
        cur = this.nearest(x, y, def.radius, seen);
      }
      this.events.push({ t: 'arc', pts });
      return;
    }
    for (let i = 0; i < count; i++) {
      const a = aim + (count > 1 ? (i / (count - 1) - 0.5) * def.spread : 0);
      const b = this.bullets.spawn();
      b.weapon = w.id;
      b.kind = def.kind;
      b.x = b.ox = w.x;
      b.y = b.oy = w.y;
      b.vx = Math.cos(a) * def.speed;
      b.vy = Math.sin(a) * def.speed;
      b.t = 0;
      b.life = def.kind === 'lob'
        ? Math.max(0.25, Math.hypot(target.x - w.x, target.y - w.y) / def.speed)
        : (reach * 1.1) / def.speed;
      b.damage = damage;
      b.crit = crit;
      b.pierce = def.pierce + (def.kind === 'shot' ? s.pierce : 0);
      b.knock = def.knock;
      b.r = def.radius;
      b.returning = b.refracted = false;
      b.hit.length = 0;
    }
  }

  private updateBullets(dt: number): void {
    const p = this.player;
    const list = this.bullets.active;
    for (let i = 0; i < list.length; i++) {
      const b = list[i]!;
      if (!b.active) continue;
      b.t += dt;
      if (b.kind === 'return') {
        const speed = weaponDef(b.weapon).speed;
        if (!b.returning && b.t >= b.life) {
          b.returning = true;
          b.hit.length = 0;
        }
        if (b.returning) {
          const d = Math.hypot(p.x - b.x, p.y - b.y);
          if (d < 24 || b.t > 6) {
            b.active = false;
            continue;
          }
          b.vx = ((p.x - b.x) / d) * speed * 1.15;
          b.vy = ((p.y - b.y) / d) * speed * 1.15;
        }
      } else if (b.t >= b.life) {
        b.active = false;
        if (b.kind === 'lob') {
          const x = b.ox + b.vx * b.life;
          const y = b.oy + b.vy * b.life;
          this.events.push({ t: 'boom', x, y, r: b.r });
          this.damageArea(x, y, b.r, b.damage, b.knock, b.crit);
        }
        continue;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.kind === 'lob') continue;

      const near = this.grid.query(b.x, b.y, b.r + (this.boss ? this.boss.r : 26), this.near);
      for (const e of near) {
        if (!e.active || b.hit.includes(e.uid)) continue;
        const rr = e.r + b.r;
        if ((e.x - b.x) ** 2 + (e.y - b.y) ** 2 > rr * rr) continue;
        b.hit.push(e.uid);
        const sp = Math.hypot(b.vx, b.vy) || 1;
        const crit = this.hitEnemy(e, b.damage, b.crit, (b.vx / sp) * b.knock, (b.vy / sp) * b.knock);
        if (crit && this.passive === 'refract' && !b.refracted) this.refract(b, e);
        if (b.pierce-- <= 0) {
          b.active = false;
          break;
        }
      }
    }
  }

  private refract(src: Bullet, from: Enemy): void {
    const f = PASSIVES.refract;
    const t = this.nearest(from.x, from.y, f.range, [from.uid]);
    if (!t) return;
    const a = Math.atan2(t.y - from.y, t.x - from.x);
    const b = this.bullets.spawn();
    b.weapon = 'spark';
    b.kind = 'shot';
    b.x = b.ox = from.x;
    b.y = b.oy = from.y;
    b.vx = Math.cos(a) * f.speed;
    b.vy = Math.sin(a) * f.speed;
    b.t = 0;
    b.life = (f.range * 1.2) / f.speed;
    b.damage = src.damage * f.damageRatio;
    b.crit = 0;
    b.pierce = 0;
    b.knock = 40;
    b.r = 6;
    b.returning = false;
    b.refracted = true;
    b.hit.length = 0;
    b.hit.push(from.uid);
  }

  // ---- 傷害與掉落 ----
  private damageArea(x: number, y: number, r: number, damage: number, knock: number, crit: number): void {
    // 範圍內可能連鎖觸發擊殺引爆，先複製清單再逐一處理
    const targets = this.grid.query(x, y, r + (this.boss ? this.boss.r : 26), this.area).slice();
    for (const e of targets) {
      if (!e.active) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > r + e.r) continue;
      this.hitEnemy(e, damage, crit, (dx / d) * knock, (dy / d) * knock);
    }
  }

  private hitEnemy(e: Enemy, damage: number, critChance: number, kx: number, ky: number): boolean {
    if (!e.active) return false;
    const s = this.run.stats;
    const crit = rand() < critChance;
    const v = Math.max(1, Math.round(damage * (crit ? CONFIG.critMultiplier : 1)));
    e.hp -= v;
    e.flash = 0.09;
    // 衝刺中的敵人不吃擊退，否則預告線會失準
    if (!(e.def.behavior === 'dash' && e.state === 2)) {
      e.kx += kx * e.def.knock;
      e.ky += ky * e.def.knock;
    }
    if (s.slow > 0) e.slow = 1;
    if (s.lifesteal > 0 && this.healBudget >= 1 && rand() < s.lifesteal) {
      this.healBudget -= 1;
      this.player.hp = Math.min(s.maxHp, this.player.hp + 1);
    }
    this.events.push({ t: 'hit', x: e.x, y: e.y - e.r, v, crit });
    if (e.hp <= 0) this.killEnemy(e);
    return crit;
  }

  private killEnemy(e: Enemy): void {
    e.active = false;
    this.run.kills++;
    this.events.push({ t: 'die', x: e.x, y: e.y, id: e.id });
    const luck = this.run.stats.luck;
    this.drop(e.x, e.y, false, e.def.xp + e.stashXp);
    if (rand() < e.def.oilChance * (1 + luck)) this.drop(e.x, e.y, true, e.def.oil);
    if (e.stashOil > 0) this.drop(e.x, e.y, true, e.stashOil);
    if (e.def.behavior === 'split') {
      const b = BEHAVIOR.split;
      for (let i = 0; i < b.count; i++) {
        const a = (i / b.count) * TAU + e.phase;
        const c = this.spawnEnemy(b.child, e.x + Math.cos(a) * 14, e.y + Math.sin(a) * 14);
        c.kx = Math.cos(a) * 260;
        c.ky = Math.sin(a) * 260;
      }
    }
    if (this.run.stats.killBlast > 0 && rand() < this.run.stats.killBlast) {
      const k = CONFIG.killBlast;
      this.events.push({ t: 'boom', x: e.x, y: e.y, r: k.radius });
      this.damageArea(e.x, e.y, k.radius, k.damage + k.damagePerWave * this.run.wave, 90, 0);
    }
  }

  private drop(x: number, y: number, oil: boolean, value: number): void {
    const list = this.pickups.active;
    if (list.length >= CONFIG.maxPickups) {
      // 地上太多時把價值併進現有的同類掉落物，不憑空消失
      const same = list.find((q) => q.active && q.oil === oil);
      if (same) {
        same.value += value;
        return;
      }
    }
    const q = this.pickups.spawn();
    const a = rand() * TAU;
    const v = range(40, 130);
    q.oil = oil;
    q.value = value;
    q.x = x;
    q.y = y;
    q.vx = Math.cos(a) * v;
    q.vy = Math.sin(a) * v;
    q.t = 0;
    q.pulled = false;
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    const reach = CONFIG.player.pickupRadius * (1 + this.run.stats.pickup);
    for (const q of this.pickups.active) {
      if (!q.active) continue;
      q.t += dt;
      const dx = p.x - q.x;
      const dy = p.y - q.y;
      const d = Math.hypot(dx, dy) || 1;
      if (!q.pulled && q.t > 0.25 && d < reach) {
        q.pulled = true;
        q.t = 0.25;
      }
      if (q.pulled) {
        const v = 260 + q.t * 900;
        q.vx = (dx / d) * v;
        q.vy = (dy / d) * v;
        if (d < p.r + v * dt) {
          this.collect(q);
          continue;
        }
      } else {
        const damp = Math.exp(-6 * dt);
        q.vx *= damp;
        q.vy *= damp;
      }
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (!q.pulled) this.clampToArena(q, 10);
    }
  }

  private collect(q: Pickup): void {
    if (!q.active) return;
    q.active = false;
    this.events.push({ t: 'pickup', oil: q.oil });
    if (q.oil) this.run.oil += q.value;
    else if (this.run.addXp(q.value)) this.events.push({ t: 'level' });
  }

  /** 供畫面顯示：目前場上物件數。 */
  counts(): { enemies: number; bullets: number; created: number } {
    return {
      enemies: this.enemies.active.length,
      bullets: this.bullets.active.length + this.enemyBullets.active.length,
      created: this.enemies.created + this.bullets.created + this.enemyBullets.created,
    };
  }

  /** 開發用：壓力測試時一次放入大量敵人。 */
  debugCrowd(n: number): void {
    const ids: EnemyId[] = ['foam', 'dart', 'spitter', 'brood', 'mite'];
    for (let i = 0; i < n; i++) {
      const a = rand() * TAU;
      const d = range(200, R - 40);
      this.spawnEnemy(pick(ids), Math.cos(a) * d, Math.sin(a) * d);
    }
  }
}

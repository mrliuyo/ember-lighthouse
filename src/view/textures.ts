import { Graphics, Rectangle, type Renderer, type Texture } from 'pixi.js';
import { CHARACTER_IDS, type CharacterId } from '../data/characters.ts';
import { ENEMY_IDS, type EnemyId } from '../data/enemies.ts';
import { WEAPON_IDS, type WeaponId } from '../data/weapons.ts';
import { C } from './theme.ts';

/** 傳入原色、回傳實際使用的顏色；受擊閃白就是把所有顏色換成白色再畫一次。 */
type Paint = (c: number) => number;
const EYE = 0xfff1c9;

function drawKeeper(g: Graphics, id: CharacterId): void {
  const coat = { wick: 0xc23b22, anchor: 0x2d5f73, gale: 0x3f7d54, prism: 0x6a4a86 }[id];
  const w = id === 'anchor' ? 15 : id === 'gale' ? 10.5 : 12.5;
  // 影子、靴子
  g.ellipse(0, 21, w + 3, 4).fill({ color: C.ink, alpha: 0.2 });
  g.roundRect(-8, 14, 6, 7, 2).roundRect(2, 14, 6, 7, 2).fill(C.ink);
  // 斗篷
  g.moveTo(-w * 0.55, -3).lineTo(w * 0.55, -3).lineTo(w, 16).lineTo(-w, 16).closePath().fill(coat).stroke({ width: 2, color: C.ink, join: 'round' });
  // 燈籠頭：提環、玻璃、火焰
  g.arc(0, -21, 5, Math.PI, 0).stroke({ width: 2, color: C.ink });
  g.roundRect(-9, -21, 18, 18, 4).fill(0xfff0c4).stroke({ width: 2.5, color: C.ink });
  g.moveTo(0, -18).quadraticCurveTo(6, -10, 3, -6).lineTo(-3, -6).quadraticCurveTo(-6, -10, 0, -18).fill(C.lamp);
  g.circle(0, -8, 2).fill(C.lampHot);
  if (id === 'wick') g.moveTo(-6, 0).lineTo(9, 3).lineTo(7, 7).lineTo(-7, 4).closePath().fill(C.lampHot);
  if (id === 'anchor') {
    g.rect(-1.5, 2, 3, 10).fill(C.paper);
    g.arc(0, 8, 5.5, 0, Math.PI).stroke({ width: 2.5, color: C.paper });
    g.roundRect(-13, -23, 26, 5, 2).fill(C.ink);
  }
  if (id === 'gale') {
    g.moveTo(-5, -1).lineTo(-20, -4).lineTo(-16, 1).lineTo(-21, 5).lineTo(-5, 4).closePath().fill(C.paper).stroke({ width: 1.5, color: C.ink });
  }
  if (id === 'prism') {
    g.poly([0, 1, 6, 7, 0, 13, -6, 7]).fill(C.foam).stroke({ width: 1.5, color: C.ink });
    g.moveTo(-11, -21).lineTo(0, -30).lineTo(11, -21).closePath().fill(0x6a4a86).stroke({ width: 2, color: C.ink, join: 'round' });
  }
}

function drawEnemy(g: Graphics, id: EnemyId, p: Paint): void {
  const ink = p(0x16232c);
  const body = p(0x24363f);
  const eye = p(EYE);
  switch (id) {
    case 'foam':
      g.circle(-6, 4, 10).circle(6, 5, 9).circle(0, -5, 11).circle(-10, -4, 5).fill(ink);
      g.circle(9, -8, 3.5).fill(p(0x3d545e));
      g.circle(-4, -4, 3.2).circle(5, -4, 3.2).fill(eye);
      g.circle(-3.4, -3.4, 1.3).circle(5.6, -3.4, 1.3).fill(ink);
      break;
    case 'dart':
      // 朝右繪製，執行時依角度旋轉
      g.moveTo(24, 0).quadraticCurveTo(4, -13, -14, -5).lineTo(-22, -13).lineTo(-18, 0).lineTo(-22, 13).lineTo(-14, 5).quadraticCurveTo(4, 13, 24, 0).fill(p(0x2b2540));
      g.moveTo(2, -8).lineTo(-8, -18).lineTo(-8, -6).closePath().fill(p(0xb23a48));
      g.moveTo(2, 8).lineTo(-8, 18).lineTo(-8, 6).closePath().fill(p(0xb23a48));
      g.circle(10, -3.5, 2.4).circle(10, 3.5, 2.4).fill(eye);
      break;
    case 'spitter':
      for (const x of [-11, -4, 4, 11]) g.moveTo(x * 0.7, 4).quadraticCurveTo(x * 1.5, 12, x, 20);
      g.stroke({ width: 4, color: p(0x5b2a55), cap: 'round' });
      g.moveTo(-13, 6).quadraticCurveTo(-14, -20, 0, -23).quadraticCurveTo(14, -20, 13, 6).closePath().fill(p(0x5b2a55));
      g.circle(0, -5, 7).fill(eye);
      g.circle(0, -4, 3.2).fill(ink);
      break;
    case 'brood':
      g.ellipse(0, 1, 23, 25).fill(p(0x1d4a4a));
      g.moveTo(-8, -20).lineTo(-3, -9).lineTo(-10, -1).lineTo(-2, 8).lineTo(-6, 20).stroke({ width: 3, color: p(0x7fd1b9) });
      g.circle(9, -7, 4.5).circle(12, 6, 3.6).circle(3, 14, 3).fill(p(0x7fd1b9));
      g.circle(9, -7, 1.8).circle(12, 6, 1.5).fill(ink);
      break;
    case 'mite':
      g.circle(0, 0, 9).fill(p(0x1d4a4a));
      g.circle(0, -1, 4).fill(p(0x7fd1b9));
      g.circle(0, -1, 1.7).fill(ink);
      break;
    case 'crab':
      for (const s of [-1, 1]) {
        g.moveTo(s * 10, 5).lineTo(s * 20, 12).moveTo(s * 9, 8).lineTo(s * 15, 17).stroke({ width: 3, color: p(0x8a3d1c), cap: 'round' });
        g.circle(s * 18, -9, 6).fill(p(0xb5562a));
        g.moveTo(s * 18, -9).lineTo(s * 15, -17).lineTo(s * 21, -17).closePath().fill(p(C.salt));
      }
      g.ellipse(0, 3, 15, 11).fill(p(0xb5562a));
      // 背上的贓物袋
      g.ellipse(0, -8, 10, 9).fill(p(0xd9b65f)).stroke({ width: 2, color: ink });
      g.circle(-5, 4, 2.4).circle(5, 4, 2.4).fill(ink);
      break;
    case 'conch':
      g.moveTo(-18, 12).quadraticCurveTo(-20, -18, 4, -20).quadraticCurveTo(24, -12, 17, 12).closePath().fill(p(0x3c6a86));
      g.moveTo(-10, 7).quadraticCurveTo(-10, -11, 3, -12).quadraticCurveTo(13, -9, 9, 3).quadraticCurveTo(4, 9, -1, 4).quadraticCurveTo(-3, -3, 3, -4).stroke({ width: 3, color: p(0xcfe5e0) });
      g.roundRect(-20, 10, 40, 7, 3).fill(body);
      g.circle(13, 13, 2.2).fill(eye);
      break;
    case 'bell':
      for (const x of [-40, -20, 0, 20, 40]) g.moveTo(x, 44).quadraticCurveTo(x * 1.3, 62, x * 1.1 + 8, 78);
      g.stroke({ width: 9, color: p(0x241d33), cap: 'round' });
      g.arc(0, -56, 13, Math.PI, 0).stroke({ width: 8, color: p(0x2f4a48) });
      g.moveTo(-30, -44).quadraticCurveTo(0, -66, 30, -44).quadraticCurveTo(40, 18, 62, 42).lineTo(-62, 42).quadraticCurveTo(-40, 18, -30, -44).fill(p(0x3d625c)).stroke({ width: 5, color: ink, join: 'round' });
      g.roundRect(-66, 38, 132, 14, 6).fill(p(0x2f4a48)).stroke({ width: 4, color: ink });
      g.moveTo(-36, -22).lineTo(36, -22).stroke({ width: 4, color: p(0x2f4a48) });
      g.circle(-38, 22, 7).circle(-30, 31, 5).circle(43, 26, 6).fill(p(0x9db5a6));
      g.ellipse(0, 6, 22, 16).fill(eye).stroke({ width: 4, color: ink });
      g.ellipse(0, 6, 6, 13).fill(p(C.lamp));
      break;
  }
}

function drawWeapon(g: Graphics, id: WeaponId): void {
  const o = { width: 2, color: C.ink, join: 'round' as const };
  switch (id) {
    case 'spark':
      g.moveTo(-10, -3).lineTo(12, -4).lineTo(12, 2).lineTo(-3, 3).lineTo(-6, 11).lineTo(-13, 9).closePath().fill(0x9b7a4c).stroke(o);
      g.rect(8, -5, 7, 8).fill(C.lamp).stroke(o);
      break;
    case 'salt':
      g.moveTo(-13, -4).lineTo(4, -4).lineTo(15, -9).lineTo(15, 9).lineTo(4, 4).lineTo(-13, 4).closePath().fill(C.foam).stroke(o);
      g.roundRect(-8, 3, 9, 8, 2).fill(C.white).stroke(o);
      break;
    case 'harpoon':
      g.rect(-16, -1.8, 26, 3.6).fill(0x7c5a38).stroke(o);
      g.poly([20, 0, 8, -7, 11, 0, 8, 7]).fill(0xaebfc2).stroke(o);
      break;
    case 'jar':
      g.circle(0, 2, 10).fill(0x2f8f83).stroke(o);
      g.rect(-4, -13, 8, 6).fill(0xc9a26a).stroke(o);
      g.circle(-3, 1, 3).fill(0xc8f5cf);
      break;
    case 'paddle':
      g.rect(-16, -2, 20, 4).fill(0x9b6b3f).stroke(o);
      g.ellipse(9, 0, 9, 7).fill(0xc98d50).stroke(o);
      g.rect(4, -1, 10, 2).fill(C.lamp);
      break;
    case 'filament':
      g.roundRect(-13, -5, 9, 10, 2).fill(0x7d8a8f).stroke(o);
      g.circle(5, 0, 9).fill({ color: 0xfff0c4 }).stroke(o);
      g.moveTo(-2, 0).lineTo(2, -4).lineTo(5, 4).lineTo(8, -4).lineTo(11, 0).stroke({ width: 2, color: C.lamp });
      break;
    case 'horn':
      g.moveTo(-14, -3).lineTo(2, -4).quadraticCurveTo(10, -5, 14, -12).lineTo(14, 12).quadraticCurveTo(10, 5, 2, 4).lineTo(-14, 3).closePath().fill(0xd9a53c).stroke(o);
      break;
  }
}

export interface Textures {
  keepers: Record<CharacterId, Texture>;
  enemies: Record<EnemyId, Texture>;
  enemiesFlash: Record<EnemyId, Texture>;
  weapons: Record<WeaponId, Texture>;
  bulletSpark: Texture;
  bulletSalt: Texture;
  enemyBullet: Texture;
  oil: Texture;
  light: Texture;
  ring: Texture;
  disc: Texture;
  dot: Texture;
  ripple: Texture;
  lane: Texture;
}

/** 啟動時把所有向量圖烘成貼圖，遊戲中只用 Sprite，才能大量合批。 */
export function bakeTextures(renderer: Renderer): Textures {
  const bake = (draw: (g: Graphics) => void, half = 0, resolution = 3): Texture => {
    const g = new Graphics();
    draw(g);
    // 固定以原點為中心的方形範圍，Sprite 用 anchor 0.5 就能對齊邏輯座標
    const tex = renderer.generateTexture({
      target: g, resolution, antialias: true,
      ...(half ? { frame: new Rectangle(-half, -half, half * 2, half * 2) } : {}),
    });
    g.destroy();
    return tex;
  };
  const map = <K extends string>(ids: readonly K[], f: (id: K) => Texture) =>
    Object.fromEntries(ids.map((id) => [id, f(id)])) as Record<K, Texture>;
  const half = (id: EnemyId) => (id === 'bell' ? 86 : id === 'brood' ? 30 : 28);

  return {
    keepers: map(CHARACTER_IDS, (id) => bake((g) => drawKeeper(g, id), 34)),
    enemies: map(ENEMY_IDS, (id) => bake((g) => drawEnemy(g, id, (c) => c), half(id))),
    enemiesFlash: map(ENEMY_IDS, (id) => bake((g) => drawEnemy(g, id, () => C.white), half(id))),
    weapons: map(WEAPON_IDS, (id) => bake((g) => drawWeapon(g, id), 24)),
    bulletSpark: bake((g) => {
      g.ellipse(0, 0, 11, 5.5).fill(C.lamp);
      g.ellipse(2, 0, 7, 3).fill(0xffe3a1);
    }, 14),
    bulletSalt: bake((g) => g.poly([6, 0, 0, 5, -5, 0, 0, -5]).fill(C.white).stroke({ width: 2, color: C.light }), 10),
    enemyBullet: bake((g) => {
      g.circle(0, 0, 8.5).fill(C.white);
      g.circle(0, 0, 6.5).fill(C.violet);
      g.circle(-2, -2, 2).fill(0xe7a7d4);
    }, 12),
    oil: bake((g) => {
      g.moveTo(0, -9).quadraticCurveTo(8, 1, 5, 5).quadraticCurveTo(0, 10, -5, 5).quadraticCurveTo(-8, 1, 0, -9).fill(C.oil).stroke({ width: 2, color: C.ink });
      g.circle(-2, 3, 1.6).fill(C.white);
    }, 12),
    light: bake((g) => g.poly([0, -7, 5, 0, 0, 7, -5, 0]).fill(0x3fc4b4).stroke({ width: 1.8, color: C.ink }), 10),
    ring: bake((g) => g.circle(0, 0, 96).stroke({ width: 7, color: 0xffffff }), 100, 1),
    disc: bake((g) => g.circle(0, 0, 100).fill(0xffffff), 100, 1),
    dot: bake((g) => g.circle(0, 0, 8).fill(0xffffff), 8, 2),
    ripple: bake((g) => {
      g.ellipse(0, 0, 24, 15).fill({ color: C.ink, alpha: 0.28 });
      g.ellipse(0, 0, 24, 15).stroke({ width: 2.5, color: C.ink, alpha: 0.75 });
      g.ellipse(0, 0, 13, 8).stroke({ width: 2, color: C.ink, alpha: 0.6 });
    }, 28, 2),
    lane: bake((g) => {
      for (let i = 0; i < 6; i++) g.poly([i * 40, -12, i * 40 + 18, 0, i * 40, 12, i * 40 + 10, 0]);
      g.fill(0xffffff);
    }, 0, 1),
  };
}

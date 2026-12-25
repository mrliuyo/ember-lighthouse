import type { World } from '../sim/world.ts';

/** 開發用機器人：躲開靠近的東西，順手撿掉落物。平衡模擬與 ?auto=1 共用。 */
export function steer(w: World): [number, number] {
  const p = w.player;
  let x = -p.x * 0.0011;
  let y = -p.y * 0.0011;
  for (const e of w.enemies.active) {
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.max(8, Math.hypot(dx, dy) - e.r);
    if (d > 190) continue;
    const k = (e.id === 'crab' ? 0 : 26) / (d * d) * 10;
    // 側向分量讓它繞圈而不是直直後退到場邊
    x += (dx / d) * k - (dy / d) * k * 0.5;
    y += (dy / d) * k + (dx / d) * k * 0.5;
    if (e.id === 'bell' && e.state === 2) {
      x += (p.x - e.tx + 1) * 0.05;
      y += (p.y - e.ty) * 0.05;
    }
  }
  for (const b of w.enemyBullets.active) {
    const dx = p.x - b.x;
    const dy = p.y - b.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > 110) continue;
    const side = Math.sign(dx * -b.vy + dy * b.vx) || 1;
    x += (-b.vy / 200) * side * (1 - d / 110) * 2;
    y += (b.vx / 200) * side * (1 - d / 110) * 2;
  }
  let best = Infinity;
  let gx = 0;
  let gy = 0;
  for (const q of w.pickups.active) {
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < best) {
      best = d;
      gx = (q.x - p.x) / (d || 1);
      gy = (q.y - p.y) / (d || 1);
    }
  }
  x += gx * 0.45;
  y += gy * 0.45;
  const l = Math.hypot(x, y);
  return l > 1 ? [x / l, y / l] : [x, y];
}

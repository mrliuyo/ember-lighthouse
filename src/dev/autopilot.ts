import type { Game } from '../game.ts';
import { steer } from './steer.ts';

/** 開發用 ?auto=1：把機器人的方向轉成真的鍵盤事件，走和玩家一樣的輸入路徑。選單仍要自己點。 */
export function startAutopilot(game: Game): void {
  const held = new Set<string>();
  const want = (code: string, on: boolean) => {
    if (on === held.has(code)) return;
    if (on) held.add(code);
    else held.delete(code);
    window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code }));
  };
  setInterval(() => {
    if (game.state !== 'playing' || !game.world) {
      for (const c of [...held]) want(c, false);
      return;
    }
    const [x, y] = steer(game.world);
    want('KeyA', x < -0.25);
    want('KeyD', x > 0.25);
    want('KeyW', y < -0.25);
    want('KeyS', y > 0.25);
  }, 16);
}

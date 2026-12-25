import { Application } from 'pixi.js';
import { CHARACTER_IDS, type CharacterId } from './data/characters.ts';
import { WAVES } from './data/waves.ts';
import { Game } from './game.ts';
import { C } from './view/theme.ts';

async function boot(): Promise<void> {
  const app = new Application();
  await app.init({
    resizeTo: window,
    background: C.seaDeep,
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    autoDensity: true,
    preference: 'webgl',
  });
  document.body.appendChild(app.canvas);
  const game = new Game(app);

  // 開發用跳關，正式建置會整段移除。例：?wave=10&oil=300&char=gale&god=1&crowd=200&auto=1
  if (import.meta.env.DEV) {
    Object.assign(window, { __game: game });
    const q = new URLSearchParams(location.search);
    const id = q.get('char') as CharacterId | null;
    if (q.has('auto')) (await import('./dev/autopilot.ts')).startAutopilot(game);
    if (q.has('wave') || q.has('oil') || q.has('crowd') || id) {
      game.keepRecords = false;
      game.start(id && CHARACTER_IDS.includes(id) ? id : 'wick');
      game.run!.wave = Math.min(WAVES.length, Math.max(1, Number(q.get('wave')) || 1));
      game.run!.oil += Number(q.get('oil')) || 0;
      game.beginWave();
      game.world!.god = q.has('god');
      const crowd = Number(q.get('crowd')) || 0;
      if (crowd) game.world!.debugCrowd(crowd);
    }
  }
}

boot().catch((e: unknown) => {
  console.error(e);
  const p = document.createElement('p');
  p.textContent = '遊戲無法啟動：這個瀏覽器可能不支援 WebGL，或硬體加速被關閉。';
  p.style.cssText = 'color:#ede5d0;font:18px sans-serif;padding:24px';
  document.body.replaceChildren(p);
});

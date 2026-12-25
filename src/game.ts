import { Container, Rectangle, type Application } from 'pixi.js';
import { Sound } from './audio.ts';
import type { CharacterId } from './data/characters.ts';
import type { PerkDef } from './data/perks.ts';
import { WAVES } from './data/waves.ts';
import { Input } from './input.ts';
import { Run } from './sim/run.ts';
import { World } from './sim/world.ts';
import { load, store, type Save } from './storage.ts';
import { Button } from './ui/kit.ts';
import { Hud } from './ui/hud.ts';
import { characterScreen, levelScreen, menuScreen, pauseScreen, resultScreen, shopScreen } from './ui/screens.ts';
import { Ui } from './ui/ui.ts';
import { GameView } from './view/gameView.ts';
import { bakeTextures, type Textures } from './view/textures.ts';

export type State = 'menu' | 'characters' | 'playing' | 'level' | 'paused' | 'shop' | 'result';
/** 單次模擬步長上限；掉幀時拆成多步，子彈才不會穿過敵人 */
const MAX_STEP = 1 / 60;

/** 流程控制：狀態切換、主迴圈，以及介面按鈕會呼叫的動作。 */
export class Game {
  readonly app: Application;
  readonly tex: Textures;
  readonly save: Save = load();
  readonly sound: Sound;
  readonly input = new Input();
  readonly ui = new Ui();
  readonly view: GameView;
  readonly hud: Hud;
  private readonly field = new Container();
  state: State = 'menu';
  run: Run | null = null;
  world: World | null = null;
  selectedWeapon = -1;
  confirming: 'restart' | 'menu' | null = null;
  private choices: PerkDef[] = [];
  private endDelay = 0;
  /** 開發用跳關時關掉，免得弄髒最佳紀錄 */
  keepRecords = true;

  constructor(app: Application) {
    this.app = app;
    this.tex = bakeTextures(app.renderer);
    this.sound = new Sound(this.save.sound, this.save.music);
    this.view = new GameView(this.tex);
    this.hud = new Hud(this.tex, () => this.pause());

    this.field.eventMode = 'static';
    this.field.on('pointerdown', (e) => {
      if (this.state === 'playing') this.input.startStick(e.pointerId, e.global.x, e.global.y);
    });
    app.stage.addChild(this.view.root, this.field, this.hud.root, this.ui.root);

    app.renderer.on('resize', () => this.resize());
    window.addEventListener('keydown', (e) => this.onKey(e));
    // 切到背景自動暫停
    document.addEventListener('visibilitychange', () => document.hidden && this.pause());
    window.addEventListener('blur', () => this.pause());
    app.ticker.add((t) => this.tick(Math.min(0.1, t.elapsedMS / 1000)));
    this.resize();
    this.toMenu();
  }

  private resize(): void {
    const { width, height } = this.app.screen;
    this.field.hitArea = new Rectangle(0, 0, width, height);
    this.view.resize(width, height);
    this.hud.resize(width, height);
    this.ui.resize(width, height);
    if (this.world) this.draw(this.world, 0); // 暫停中旋轉螢幕也要重算鏡頭
  }

  private setState(s: State): void {
    this.state = s;
    const inGame = s !== 'menu' && s !== 'characters' && s !== 'shop';
    this.view.root.visible = inGame;
    this.hud.root.visible = inGame && s !== 'result';
    this.input.reset();
    this.sound.intensity = s === 'playing' || s === 'level' || s === 'paused' ? (this.world?.wave.boss ? 2 : 1) : 0;
  }

  // ---- 主迴圈 ----
  tick(dt: number): void {
    const w = this.world;
    if (!w || !this.view.root.visible) return;
    if (this.state === 'playing') {
      const [ix, iy] = this.input.axis();
      const steps = Math.max(1, Math.ceil(dt / MAX_STEP - 1e-6));
      for (let i = 0; i < steps; i++) w.step(dt / steps, ix, iy);
      for (const e of w.events) this.sound.play(e);
      this.view.consume(w.events, w);
      w.events.length = 0;
      this.afterStep(w, dt);
    }
    if (this.state === 'playing' || this.state === 'result') {
      this.draw(w, dt);
    }
  }

  private draw(w: World, dt: number): void {
    this.view.update(w, this.run!.character, dt);
    this.hud.update(w, this.input, WAVES.length);
  }

  private afterStep(w: World, dt: number): void {
    if (w.outcome === 'dead') {
      // 留半秒看清楚自己是怎麼倒下的
      this.endDelay += dt;
      if (this.endDelay > 0.6) this.finish(false);
    } else if (w.outcome === 'won') {
      // 已經通關就不必再問要升什麼能力
      this.finish(true);
    } else if (this.run!.pendingLevels > 0) {
      this.showLevel();
    } else if (w.outcome === 'cleared') {
      this.openShop();
    }
  }

  // ---- 流程 ----
  toMenu(): void {
    this.run = this.world = null;
    this.setState('menu');
    this.ui.show((w, h) => menuScreen(this, w, h));
  }

  toCharacters(): void {
    this.sound.ui('tap');
    this.setState('characters');
    this.ui.show((w, h) => characterScreen(this, w, h));
  }

  start(id: CharacterId): void {
    this.sound.ui('buy');
    this.run = new Run(id);
    this.world = new World(this.run);
    this.beginWave();
  }

  /** 進入目前 run.wave 的戰鬥。 */
  beginWave(): void {
    this.world!.startWave();
    this.view.reset(this.world!);
    this.endDelay = 0;
    this.ui.show(null);
    this.setState('playing');
  }

  private showLevel(): void {
    this.choices = this.run!.rollPerks();
    this.setState('level');
    this.ui.show((w, h) => levelScreen(this, this.choices, w, h));
  }

  takePerk(id: string): void {
    if (this.state !== 'level') return;
    const old = this.run!.stats.maxHp;
    this.run!.takePerk(id);
    this.world!.applyMaxHpChange(old);
    this.sound.ui('buy');
    if (this.run!.pendingLevels > 0) this.showLevel();
    else {
      this.ui.show(null);
      this.setState('playing');
    }
  }

  private openShop(): void {
    this.run!.openShop();
    this.selectedWeapon = -1;
    this.recordProgress(this.run!.wave);
    store(this.save);
    this.setState('shop');
    this.sound.ui('clear');
    this.ui.show((w, h) => shopScreen(this, w, h));
  }

  nextWave(): void {
    if (this.state !== 'shop') return;
    this.sound.ui('tap');
    this.run!.wave++;
    this.beginWave();
  }

  private finish(won: boolean): void {
    const run = this.run!;
    const records = this.recordProgress(run.wave);
    if (won && this.keepRecords) {
      this.save.wins++;
      if (!this.save.bestTime || run.time < this.save.bestTime) {
        this.save.bestTime = run.time;
        records.push('最快通關');
      }
    }
    store(this.save);
    this.setState('result');
    this.sound.ui(won ? 'win' : 'lose');
    this.ui.show((w, h) => resultScreen(this, won, records, w, h));
  }

  private recordProgress(wave: number): string[] {
    const out: string[] = [];
    if (!this.keepRecords) return out;
    if (wave > this.save.bestWave) {
      this.save.bestWave = wave;
      out.push('最遠夜數');
    }
    if (this.run!.kills > this.save.bestKills) {
      this.save.bestKills = this.run!.kills;
      out.push('擊退數');
    }
    return out;
  }

  // ---- 暫停 ----
  pause(): void {
    if (this.state !== 'playing' || this.world?.outcome === 'dead') return;
    this.confirming = null;
    this.setState('paused');
    this.ui.show((w, h) => pauseScreen(this, w, h));
  }

  resume(): void {
    if (this.state !== 'paused') return;
    this.sound.ui('tap');
    this.ui.show(null);
    this.setState('playing');
  }

  confirm(what: 'restart' | 'menu'): void {
    if (this.confirming !== what) {
      this.confirming = what;
      this.ui.refresh();
    } else if (what === 'restart') this.start(this.run!.character);
    else this.toMenu();
  }

  // ---- 商店動作 ----
  buy(i: number): void {
    const r = this.run!.buy(i);
    this.sound.ui(r === 'merged' ? 'merge' : r === 'ok' ? 'buy' : 'deny');
    this.ui.refresh();
  }
  lock(i: number): void {
    this.run!.toggleLock(i);
    this.sound.ui('tap');
    this.ui.refresh();
  }
  reroll(): void {
    this.sound.ui(this.run!.reroll() ? 'tap' : 'deny');
    this.ui.refresh();
  }
  selectWeapon(i: number): void {
    this.selectedWeapon = this.selectedWeapon === i ? -1 : i;
    this.sound.ui('tap');
    this.ui.refresh();
  }
  merge(i: number): void {
    const k = this.run!.merge(i);
    if (k >= 0) this.selectedWeapon = k;
    this.sound.ui(k >= 0 ? 'merge' : 'deny');
    this.ui.refresh();
  }
  sell(i: number): void {
    if (this.run!.sell(i)) this.selectedWeapon = -1;
    this.sound.ui('buy');
    this.ui.refresh();
  }

  // ---- 設定 ----
  toggleSound(): void {
    this.save.sound = !this.save.sound;
    this.sound.setSound(this.save.sound);
    this.sound.ui('tap');
    store(this.save);
    this.ui.refresh();
  }
  toggleMusic(): void {
    this.save.music = !this.save.music;
    this.sound.setMusic(this.save.music);
    store(this.save);
    this.ui.refresh();
  }

  private onKey(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.state === 'playing') this.pause();
      else if (this.state === 'paused') this.resume();
      else if (this.state === 'characters') this.toMenu();
      return;
    }
    if (this.state === 'playing') {
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      return;
    }
    if (e.repeat || performance.now() < Button.lockedUntil) return;
    if (this.state === 'level' && /^(Digit|Numpad)[1-9]$/.test(e.code)) {
      const p = this.choices[Number(e.code.slice(-1)) - 1];
      if (p) this.takePerk(p.id);
      return;
    }
    if (this.ui.key(e.code, e.shiftKey)) e.preventDefault();
  }
}

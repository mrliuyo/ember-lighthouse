import { Container, Graphics, Sprite, type Text } from 'pixi.js';
import type { Input } from '../input.ts';
import type { World } from '../sim/world.ts';
import type { Textures } from '../view/textures.ts';
import { C } from '../view/theme.ts';
import { at, Button, label } from './kit.ts';

export class Hud {
  readonly root = new Container();
  private readonly bars = new Graphics();
  private readonly stick = new Graphics();
  private readonly hp: Text;
  private readonly lv: Text;
  private readonly wave: Text;
  private readonly time: Text;
  private readonly oil: Text;
  private readonly boss: Text;
  private readonly hint: Text;
  private readonly oilIcon: Sprite;
  private pause: Button;
  private w = 1;
  private h = 1;

  constructor(tex: Textures, onPause: () => void) {
    this.hp = label('', 14, C.white, { bold: true });
    this.lv = label('', 13, C.ink, { bold: true });
    this.wave = label('', 15, C.ink, { bold: true });
    this.time = label('', 30, C.ink, { bold: true });
    this.oil = label('', 18, C.ink, { bold: true });
    this.boss = label('', 14, C.white, { bold: true });
    this.hint = label('', 15, C.white, { bold: true, align: 'center' });
    this.oilIcon = new Sprite(tex.oil);
    this.oilIcon.anchor.set(0.5);
    this.pause = new Button({ w: 68, h: 44, text: '暫停', size: 15, onTap: onPause });
    this.root.addChild(this.stick, this.bars, this.hp, this.lv, this.wave, this.time, this.oilIcon, this.oil, this.boss, this.hint, this.pause);
  }

  resize(w: number, h: number): void {
    this.w = w;
    this.h = h;
    at(this.pause, w - 68 - 12, 12);
  }

  /** 只有內容真的變了才改文字；Text 每次改字都要重畫貼圖。 */
  private set(t: Text, s: string): void {
    if (t.text !== s) t.text = s;
  }

  update(world: World, input: Input, waveCount: number): void {
    const { run, player } = world;
    const { w, h } = this;
    const barW = Math.min(230, w * 0.36);
    const max = run.stats.maxHp;
    const g = this.bars.clear();

    const bar = (x: number, y: number, bw: number, bh: number, v: number, color: number) => {
      g.roundRect(x - 2, y - 2, bw + 4, bh + 4, 5).fill(C.ink);
      const f = Math.max(0, Math.min(1, v)) * bw;
      // 用直角矩形：很扁的圓角矩形在三角化後中線會露出細縫
      if (f > 1) g.rect(x, y, f, bh).fill(color);
    };
    // 左上：燈火與經驗，墊一塊紙底確保在任何背景上都讀得到
    g.roundRect(8, 8, barW + 16, 74, 6).fill({ color: C.paper, alpha: 0.9 });
    bar(16, 18, barW, 22, player.hp / max, player.hp / max < 0.3 ? 0xf0702a : C.lamp);
    bar(16, 48, barW, 7, run.xp / run.xpNeeded(), 0x3fc4b4);
    this.set(this.hp, `燈火 ${Math.ceil(player.hp)} / ${max}`);
    at(this.hp, 22, 19);
    this.set(this.lv, `等級 ${run.level}`);
    at(this.lv, 16, 59);

    // 中央：第幾夜與倒數
    const cx = w < 520 ? 16 + barW + (w - 80 - barW - 16) / 2 : w / 2;
    this.set(this.wave, `第 ${run.wave} / ${waveCount} 夜`);
    this.set(this.time, world.enraged ? '狂暴' : String(Math.ceil(world.timeLeft)));
    g.roundRect(cx - 46, 8, 92, 74, 6).fill({ color: C.paper, alpha: 0.9 });
    at(this.wave, cx - this.wave.width / 2, 12);
    at(this.time, cx - this.time.width / 2, 34);
    const urgent = world.timeLeft <= 5 || world.enraged;
    if (this.time.style.fill !== (urgent ? C.lamp : C.ink)) this.time.style.fill = urgent ? C.lamp : C.ink;

    // 右上：燈油
    this.set(this.oil, String(run.oil));
    const ow = this.oil.width + 34;
    g.roundRect(w - 12 - ow, 62, ow, 28, 6).fill({ color: C.paper, alpha: 0.9 });
    this.oilIcon.position.set(w - ow + 2, 76);
    at(this.oil, w - 18 - this.oil.width, 63);

    const boss = world.boss;
    this.boss.visible = !!boss;
    if (boss) {
      const bw = Math.min(520, w - 40);
      bar((w - bw) / 2, 100, bw, 20, boss.hp / boss.maxHp, C.violet);
      this.set(this.boss, `沉鐘 ${Math.max(0, Math.ceil(boss.hp))}`);
      at(this.boss, (w - this.boss.width) / 2, 100);
    }

    const s = this.stick.clear();
    if (input.stick.active) {
      const k = input.stick;
      s.circle(k.x, k.y, k.radius).fill({ color: C.ink, alpha: 0.18 }).stroke({ width: 2, color: C.ink, alpha: 0.5 });
      s.circle(k.x + k.dx * k.radius, k.y + k.dy * k.radius, 24).fill({ color: C.lamp, alpha: 0.85 }).stroke({ width: 2, color: C.ink });
    }

    const showHint = run.wave === 1 && world.time < 5;
    this.hint.visible = showHint;
    if (showHint) {
      this.set(this.hint, '拖曳畫面，或用 WASD／方向鍵移動\n武器會自己瞄準開火');
      const hw = this.hint.width + 28;
      g.roundRect((w - hw) / 2, h - 130, hw, this.hint.height + 18, 6).fill({ color: C.ink, alpha: 0.85 });
      at(this.hint, (w - this.hint.width) / 2, h - 121);
    }
  }
}

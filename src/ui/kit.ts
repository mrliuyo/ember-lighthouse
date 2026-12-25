import { Container, Graphics, Rectangle, Text, type FederatedPointerEvent, type FederatedWheelEvent } from 'pixi.js';
import { C, FONT } from '../view/theme.ts';

export interface LabelOpts {
  bold?: boolean;
  wrap?: number;
  align?: 'left' | 'center' | 'right';
  font?: string;
  lineHeight?: number;
}

export function label(text: string, size: number, color: number = C.ink, o: LabelOpts = {}): Text {
  const t = new Text({
    text,
    style: {
      fontFamily: o.font ?? FONT,
      fontSize: size,
      fontWeight: o.bold ? '700' : '400',
      fill: color,
      align: o.align ?? 'left',
      lineHeight: o.lineHeight ?? Math.round(size * 1.45),
      padding: 4,
      // 中文沒有空格，一定要 breakWords 才會換行
      ...(o.wrap ? { wordWrap: true, wordWrapWidth: o.wrap, breakWords: true } : {}),
    },
  });
  t.eventMode = 'none';
  return t;
}

export function at<T extends Container>(o: T, x: number, y: number): T {
  o.position.set(Math.round(x), Math.round(y));
  return o;
}

export function panel(w: number, h: number, fill: number = C.paper, stroke: number = C.ink, width = 2): Graphics {
  const g = new Graphics().roundRect(0, 0, w, h, 6).fill(fill);
  if (width) g.stroke({ width, color: stroke, alignment: 1 });
  g.eventMode = 'none';
  return g;
}

export interface ButtonOpts {
  w: number;
  h: number;
  text?: string;
  /** 自訂內容（卡片型按鈕），會放在文字的位置 */
  content?: Container;
  kind?: 'primary' | 'plain';
  size?: number;
  disabled?: boolean;
  /** 選取／鎖定等「開啟中」狀態，用粗外框表示 */
  on?: boolean;
  onTap: () => void;
}

export class Button extends Container {
  /** 拖曳捲動後放開手指時，不該觸發剛好在手指下的按鈕 */
  static suppressTap = false;
  /** 換畫面後短暫鎖住，避免連點兩下時第二下誤觸新畫面的按鈕 */
  static lockedUntil = 0;
  readonly o: ButtonOpts;
  private readonly bg = new Graphics();
  private hover = false;
  private pressed = false;
  private focus = false;

  constructor(o: ButtonOpts) {
    super();
    this.o = o;
    this.addChild(this.bg);
    if (o.content) {
      o.content.eventMode = 'none';
      this.addChild(o.content);
    }
    if (o.text) {
      const color = o.disabled ? C.inkSoft : o.kind === 'primary' ? C.white : C.ink;
      const t = label(o.text, o.size ?? 16, color, { bold: true, align: 'center' });
      // 文字太長時縮小，不讓它超出按鈕
      const s = Math.min(1, (o.w - 12) / t.width);
      t.scale.set(s);
      this.addChild(at(t, (o.w - t.width) / 2, (o.h - t.height) / 2));
    }
    this.hitArea = new Rectangle(0, 0, o.w, o.h);
    this.eventMode = 'static';
    this.cursor = o.disabled ? 'default' : 'pointer';
    this.on('pointerover', () => this.set({ hover: true }));
    this.on('pointerout', () => this.set({ hover: false, pressed: false }));
    this.on('pointerdown', () => {
      Button.suppressTap = false;
      this.set({ pressed: true });
    });
    this.on('pointerup', () => this.set({ pressed: false }));
    this.on('pointerupoutside', () => this.set({ pressed: false, hover: false }));
    this.on('pointertap', () => {
      if (!Button.suppressTap) this.activate();
    });
    this.redraw();
  }

  activate(): void {
    if (!this.o.disabled && performance.now() >= Button.lockedUntil) this.o.onTap();
  }

  setFocus(v: boolean): void {
    this.focus = v;
    this.redraw();
  }

  private set(s: { hover?: boolean; pressed?: boolean }): void {
    if (this.destroyed || this.o.disabled) return;
    if (s.hover !== undefined) this.hover = s.hover;
    if (s.pressed !== undefined) this.pressed = s.pressed;
    this.redraw();
  }

  private redraw(): void {
    const { w, h, kind, disabled, on } = this.o;
    const primary = kind === 'primary';
    let fill: number = primary ? C.lamp : C.paper;
    if (this.hover) fill = primary ? 0xe65a3e : C.white;
    if (this.pressed) fill = primary ? 0xb23520 : C.paperDeep;
    if (disabled) fill = C.disabled;
    this.bg.clear().roundRect(0, 0, w, h, 6).fill(fill);
    this.bg.stroke({ width: on ? 4 : 2, color: on ? C.light : disabled ? 0x948d7a : C.ink, alignment: 1 });
    if (this.focus) this.bg.roundRect(-5, -5, w + 10, h + 10, 9).stroke({ width: 3, color: C.lampHot });
  }
}

/** 垂直捲動區：滑鼠滾輪或拖曳。內容比視窗短時不捲。 */
export class Scroll extends Container {
  readonly content = new Container();
  private readonly max: number;
  private readonly bar = new Graphics();
  private readonly viewH: number;
  private readonly contentH: number;
  private readonly onMove: (y: number) => void;

  constructor(w: number, h: number, body: Container, contentH: number, startY: number, onMove: (y: number) => void) {
    super();
    this.viewH = h;
    this.contentH = contentH;
    this.max = Math.max(0, contentH - h);
    this.onMove = onMove;
    const mask = new Graphics().rect(-8, 0, w + 16, h).fill(0xffffff);
    this.content.addChild(body);
    this.addChild(this.content, mask, at(this.bar, w + 3, 0));
    this.content.mask = mask;
    this.eventMode = 'static';
    this.hitArea = new Rectangle(-8, 0, w + 16, h);
    let from = -1;
    let base = 0;
    this.on('pointerdown', (e: FederatedPointerEvent) => {
      Button.suppressTap = false;
      from = e.global.y;
      base = this.content.y;
    });
    this.on('globalpointermove', (e: FederatedPointerEvent) => {
      if (from < 0 || !this.max) return;
      const d = e.global.y - from;
      if (Math.abs(d) > 8) Button.suppressTap = true;
      if (Button.suppressTap) this.moveTo(base + d);
    });
    const stop = () => (from = -1);
    this.on('pointerup', stop);
    this.on('pointerupoutside', stop);
    this.on('wheel', (e: FederatedWheelEvent) => this.moveTo(this.content.y - e.deltaY));
    this.moveTo(startY);
  }

  private moveTo(y: number): void {
    this.content.y = Math.min(0, Math.max(-this.max, y));
    this.onMove(this.content.y);
    this.bar.clear();
    if (!this.max) return;
    const len = Math.max(30, (this.viewH * this.viewH) / this.contentH);
    this.bar.roundRect(0, (-this.content.y / this.max) * (this.viewH - len), 4, len, 2).fill({ color: C.ink, alpha: 0.45 });
  }

  /** 鍵盤焦點移到畫面外的按鈕時，把它捲進來。 */
  reveal(b: Container): void {
    const y = this.toLocal(b.getGlobalPosition()).y;
    const h = b.height;
    if (y < 8) this.moveTo(this.content.y - y + 8);
    else if (y + h > this.viewH) this.moveTo(this.content.y - (y + h - this.viewH) - 8);
  }
}

import { Container } from 'pixi.js';
import { Button, Scroll } from './kit.ts';

export type Screen = (w: number, h: number) => Container;

/** 目前畫面的容器。狀態一變就整個重建，不做局部更新；選單類畫面這樣最不容易出錯。 */
export class Ui {
  readonly root = new Container();
  /** 給可捲動畫面記住捲動位置，重建後不會跳回頂端 */
  scrollY = 0;
  private screen: Screen | null = null;
  private current: Container | null = null;
  private w = 1;
  private h = 1;
  private focusIndex = -1;

  resize(w: number, h: number): void {
    this.w = w;
    this.h = h;
    this.refresh();
  }

  show(screen: Screen | null): void {
    this.screen = screen;
    this.scrollY = 0;
    this.focusIndex = -1;
    Button.lockedUntil = performance.now() + 250;
    this.refresh();
  }

  refresh(): void {
    // 可能正在這棵樹的按鈕事件裡，先移除、等事件派送完再銷毀
    const old = this.current;
    if (old) {
      this.root.removeChild(old);
      queueMicrotask(() => old.destroy({ children: true }));
    }
    this.current = this.screen ? this.screen(this.w, this.h) : null;
    if (this.current) this.root.addChild(this.current);
    if (this.focusIndex >= 0) this.applyFocus();
  }

  get visible(): boolean {
    return this.screen !== null;
  }

  private buttons(): Button[] {
    const out: Button[] = [];
    const walk = (c: Container) => {
      if (c instanceof Button) {
        if (!c.o.disabled) out.push(c);
      } else for (const k of c.children) walk(k);
    };
    if (this.current) walk(this.current);
    return out;
  }

  private applyFocus(): void {
    const list = this.buttons();
    this.focusIndex = Math.min(this.focusIndex, list.length - 1);
    list.forEach((b, i) => b.setFocus(i === this.focusIndex));
    const b = list[this.focusIndex];
    for (let p = b?.parent; b && p; p = p.parent) if (p instanceof Scroll) p.reveal(b);
  }

  /** 回傳 true 表示這個按鍵已被介面用掉。 */
  key(code: string, shift: boolean): boolean {
    if (!this.current) return false;
    const n = this.buttons().length;
    if (!n) return false;
    const back = code === 'ArrowUp' || code === 'ArrowLeft' || code === 'KeyW' || code === 'KeyA' || (code === 'Tab' && shift);
    const next = code === 'ArrowDown' || code === 'ArrowRight' || code === 'KeyS' || code === 'KeyD' || (code === 'Tab' && !shift);
    if (back || next) {
      this.focusIndex = this.focusIndex < 0 ? (back ? n - 1 : 0) : (this.focusIndex + (next ? 1 : n - 1)) % n;
      this.applyFocus();
      return true;
    }
    if ((code === 'Enter' || code === 'Space') && this.focusIndex >= 0) {
      this.buttons()[this.focusIndex]?.activate();
      return true;
    }
    return false;
  }
}

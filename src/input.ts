const KEYS: Record<string, [number, number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};
const STICK_RADIUS = 56;

/** 鍵盤＋浮動搖桿：手指按在畫面哪裡，搖桿就從哪裡長出來。 */
export class Input {
  private readonly down = new Set<string>();
  private pointer = -1;
  readonly stick = { active: false, x: 0, y: 0, dx: 0, dy: 0, radius: STICK_RADIUS };

  constructor() {
    // 用 e.code（實體鍵位），中文輸入法開著也能移動
    window.addEventListener('keydown', (e) => {
      if (e.code in KEYS) this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.reset());
    window.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.pointer) return;
      const s = this.stick;
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      const d = Math.hypot(dx, dy);
      const k = d > STICK_RADIUS ? STICK_RADIUS / d : 1;
      s.dx = (dx * k) / STICK_RADIUS;
      s.dy = (dy * k) / STICK_RADIUS;
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId === this.pointer) this.releaseStick();
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  startStick(id: number, x: number, y: number): void {
    if (this.stick.active) return;
    this.pointer = id;
    Object.assign(this.stick, { active: true, x, y, dx: 0, dy: 0 });
  }

  private releaseStick(): void {
    this.pointer = -1;
    this.stick.active = false;
    this.stick.dx = this.stick.dy = 0;
  }

  reset(): void {
    this.down.clear();
    this.releaseStick();
  }

  axis(): [number, number] {
    const s = this.stick;
    if (s.active) return Math.hypot(s.dx, s.dy) < 0.15 ? [0, 0] : [s.dx, s.dy];
    let x = 0;
    let y = 0;
    for (const k of this.down) {
      x += KEYS[k]![0];
      y += KEYS[k]![1];
    }
    // W 和 ↑ 同時按不該變兩倍速
    x = Math.sign(x);
    y = Math.sign(y);
    const l = Math.hypot(x, y) || 1;
    return [x / l, y / l];
  }
}

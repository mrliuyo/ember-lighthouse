/** 均勻網格空間分割：碰撞查詢只看附近的格子，不必 子彈×敵人 全部比對。 */
export class Grid<T extends { x: number; y: number }> {
  private readonly cells: T[][];
  private readonly size: number;
  private readonly half: number;
  private readonly n: number;

  constructor(half: number, size: number) {
    this.half = half;
    this.size = size;
    this.n = Math.ceil((half * 2) / size);
    this.cells = Array.from({ length: this.n * this.n }, () => []);
  }

  private idx(v: number): number {
    const i = Math.floor((v + this.half) / this.size);
    return i < 0 ? 0 : i >= this.n ? this.n - 1 : i;
  }

  rebuild(items: readonly T[]): void {
    for (const c of this.cells) c.length = 0;
    for (const it of items) this.cells[this.idx(it.y) * this.n + this.idx(it.x)]!.push(it);
  }

  /** 把方形範圍內的候選者放進 out（呼叫端重用陣列，避免 GC）。 */
  query(x: number, y: number, r: number, out: T[]): T[] {
    out.length = 0;
    const x0 = this.idx(x - r);
    const x1 = this.idx(x + r);
    const y1 = this.idx(y + r);
    for (let cy = this.idx(y - r); cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const cell = this.cells[cy * this.n + cx]!;
        for (let i = 0; i < cell.length; i++) out.push(cell[i]!);
      }
    }
    return out;
  }
}

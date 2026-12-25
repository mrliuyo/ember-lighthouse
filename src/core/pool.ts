/**
 * 物件池。active 是緊密陣列；失效物件只標記 active=false，等 sweep() 一次回收，
 * 所以同一個 step 裡拿到的參考不會突然變成別的物件。
 * （對照 Unity：等同 ObjectPool<T>，差別是釋放延後到影格尾端。）
 */
export class Pool<T extends { active: boolean }> {
  readonly active: T[] = [];
  private readonly free: T[] = [];
  private readonly make: () => T;
  created = 0;

  constructor(make: () => T, prewarm = 0) {
    this.make = make;
    for (let i = 0; i < prewarm; i++) {
      this.free.push(make());
      this.created++;
    }
  }

  spawn(): T {
    let o = this.free.pop();
    if (!o) {
      o = this.make();
      this.created++;
    }
    o.active = true;
    this.active.push(o);
    return o;
  }

  sweep(): void {
    const a = this.active;
    for (let i = a.length - 1; i >= 0; i--) {
      const o = a[i]!;
      if (o.active) continue;
      const last = a.pop()!;
      if (last !== o) a[i] = last;
      this.free.push(o);
    }
  }

  clear(): void {
    for (const o of this.active) o.active = false;
    this.sweep();
  }
}

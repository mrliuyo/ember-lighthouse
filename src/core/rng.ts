let source: () => number = Math.random;

/** 固定種子，供測試與平衡模擬重現結果；傳 null 還原成 Math.random。 */
export function seedRng(seed: number | null): void {
  if (seed === null) {
    source = Math.random;
    return;
  }
  let a = seed >>> 0;
  source = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rand = (): number => source();
export const range = (a: number, b: number): number => a + (b - a) * source();
export const pick = <T>(a: readonly T[]): T => a[Math.floor(source() * a.length)]!;

export function weighted<T>(items: readonly T[], weight: (t: T) => number): T {
  let total = 0;
  for (const i of items) total += weight(i);
  let r = source() * total;
  for (const i of items) {
    r -= weight(i);
    if (r < 0) return i;
  }
  return items[items.length - 1]!;
}

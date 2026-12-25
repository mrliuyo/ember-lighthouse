export interface Save {
  sound: boolean;
  music: boolean;
  bestWave: number;
  bestKills: number;
  wins: number;
  /** 最快通關秒數，0 表示還沒通關 */
  bestTime: number;
}
const KEY = 'ember-lighthouse/v1';
const DEFAULTS: Save = { sound: true, music: true, bestWave: 0, bestKills: 0, wins: 0, bestTime: 0 };

/** 存檔可能不存在、損毀，或被無痕模式擋掉；任何情況都要能開遊戲。 */
export function load(): Save {
  const out: Save = { ...DEFAULTS };
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (raw && typeof raw === 'object') {
      const r = raw as Record<string, unknown>;
      for (const k of ['bestWave', 'bestKills', 'wins', 'bestTime'] as const) {
        const v = r[k];
        if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out[k] = v;
      }
      for (const k of ['sound', 'music'] as const) if (typeof r[k] === 'boolean') out[k] = r[k];
    }
  } catch {
    // 用預設值
  }
  return out;
}

export function store(s: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // 存不進去就只在本次有效
  }
}

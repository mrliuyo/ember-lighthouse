import type { Fx } from './sim/world.ts';

type Wave = OscillatorType;
/** 全部用 Web Audio 合成，沒有任何音檔。 */
export class Sound {
  private ctx: AudioContext | null = null;
  private sfx!: GainNode;
  private music!: GainNode;
  private noise!: AudioBuffer;
  private soundOn: boolean;
  private musicOn: boolean;
  private readonly last = new Map<string, number>();
  private nextStep = 0;
  private step = 0;
  /** 0 = 選單、1 = 戰鬥、2 = 首領 */
  intensity = 0;

  constructor(soundOn: boolean, musicOn: boolean) {
    this.soundOn = soundOn;
    this.musicOn = musicOn;
    // 手機瀏覽器只允許在使用者手勢內啟動聲音；iOS 的 pointerdown 不算手勢，所以 pointerup 也要聽
    for (const ev of ['pointerdown', 'pointerup', 'keydown']) window.addEventListener(ev, () => this.unlock(), { capture: true });
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend().catch(() => {});
      else void this.ctx.resume().catch(() => {});
    });
    setInterval(() => this.schedule(), 90);
  }

  private unlock(): void {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
      } catch {
        return; // 沒有音訊裝置時安靜地玩
      }
      const c = this.ctx;
      const comp = c.createDynamicsCompressor();
      comp.connect(c.destination);
      this.sfx = c.createGain();
      this.music = c.createGain();
      this.sfx.connect(comp);
      this.music.connect(comp);
      this.applyVolumes();
      this.noise = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    // iOS 切回前景可能停在 interrupted，下一次點擊再補救一次
    if (this.ctx.state !== 'running' && !document.hidden) void this.ctx.resume().catch(() => {});
  }

  setSound(on: boolean): void {
    this.soundOn = on;
    this.applyVolumes();
  }
  setMusic(on: boolean): void {
    this.musicOn = on;
    this.applyVolumes();
  }
  private applyVolumes(): void {
    if (!this.ctx) return;
    this.sfx.gain.value = this.soundOn ? 0.5 : 0;
    this.music.gain.value = this.musicOn ? 0.2 : 0;
  }

  /** 同一種音效太密集時略過，避免幾十個敵人同時中彈時爆音。 */
  private gate(key: string, gap: number): boolean {
    if (!this.ctx || !this.soundOn || this.ctx.state !== 'running') return false;
    const now = this.ctx.currentTime;
    if (now - (this.last.get(key) ?? -1) < gap) return false;
    this.last.set(key, now);
    return true;
  }

  private tone(type: Wave, f0: number, f1: number, dur: number, vol: number, at = 0, out: GainNode = this.sfx): void {
    const c = this.ctx!;
    const t = c.currentTime + at;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private hiss(freq: number, dur: number, vol: number, type: BiquadFilterType = 'bandpass', at = 0, out: GainNode = this.sfx): void {
    const c = this.ctx!;
    const t = c.currentTime + at;
    const s = c.createBufferSource();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    s.buffer = this.noise;
    f.type = type;
    f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(out);
    s.start(t);
    s.stop(t + dur);
  }

  play(e: Fx): void {
    const v = 0.94 + Math.random() * 0.12;
    switch (e.t) {
      case 'shoot':
        if (!this.gate(`s-${e.w}`, 0.05)) return;
        if (e.w === 'spark') { this.tone('triangle', 720 * v, 180, 0.09, 0.22); this.hiss(3200, 0.05, 0.12); }
        else if (e.w === 'salt') this.hiss(4200, 0.13, 0.28, 'highpass');
        else if (e.w === 'harpoon') { this.tone('sawtooth', 210 * v, 70, 0.16, 0.18); this.hiss(1400, 0.1, 0.15); }
        else if (e.w === 'jar') this.tone('sine', 260 * v, 420, 0.14, 0.2);
        else if (e.w === 'paddle') this.hiss(900, 0.2, 0.22);
        else if (e.w === 'filament') { this.tone('square', 1500 * v, 300, 0.08, 0.09); this.hiss(6000, 0.07, 0.12); }
        else { this.tone('sawtooth', 98, 92, 0.4, 0.17); this.tone('square', 147, 140, 0.35, 0.07); }
        break;
      case 'hit': if (this.gate('hit', 0.045)) this.tone('sine', (e.crit ? 520 : 300) * v, 110, 0.06, e.crit ? 0.25 : 0.13); break;
      case 'die': if (this.gate('die', 0.05)) { this.tone('sine', 230 * v, 55, 0.15, 0.22); this.hiss(700, 0.12, 0.13, 'lowpass'); } break;
      case 'boom': if (this.gate('boom', 0.07)) { this.hiss(420, 0.38, 0.6, 'lowpass'); this.tone('sine', 120, 35, 0.32, 0.4); } break;
      case 'flare': if (this.gate('flare', 0.1)) { this.tone('triangle', 300, 900, 0.3, 0.25); this.hiss(2500, 0.3, 0.18); } break;
      case 'hurt': if (this.gate('hurt', 0.1)) { this.tone('sawtooth', 190, 60, 0.26, 0.35); this.hiss(500, 0.15, 0.3, 'lowpass'); } break;
      case 'pickup': if (this.gate('pickup', 0.045)) this.tone('sine', (e.oil ? 660 : 990) * v, e.oil ? 880 : 1320, 0.07, 0.1); break;
      case 'level': if (this.gate('level', 0.2)) [523, 659, 880].forEach((f, i) => this.tone('triangle', f, f, 0.26, 0.22, i * 0.08)); break;
      case 'mend': if (this.gate('mend', 0.3)) this.tone('sine', 420, 640, 0.4, 0.13); break;
      case 'spit': if (this.gate('spit', 0.12)) this.tone('sine', 340 * v, 130, 0.13, 0.13); break;
      case 'dash': if (this.gate('dash', 0.1)) this.hiss(1800, 0.2, 0.17); break;
      case 'toll': if (this.gate('toll', 0.2)) [110, 167, 262].forEach((f, i) => this.tone('sine', f, f * 0.985, 1.5 - i * 0.35, 0.3 / (i + 1))); break;
      case 'slam': if (this.gate('slam', 0.2)) { this.hiss(260, 0.6, 0.9, 'lowpass'); this.tone('sine', 90, 28, 0.6, 0.6); } break;
      case 'enrage': if (this.gate('enrage', 1)) this.tone('sawtooth', 70, 210, 0.9, 0.3); break;
      case 'revive': if (this.gate('revive', 1)) [262, 392, 523, 784].forEach((f, i) => this.tone('triangle', f, f, 0.5, 0.24, i * 0.1)); break;
    }
  }

  ui(kind: 'tap' | 'buy' | 'merge' | 'deny' | 'win' | 'lose' | 'clear'): void {
    if (!this.gate(`ui-${kind}`, 0.03)) return;
    if (kind === 'tap') this.tone('triangle', 480, 380, 0.06, 0.16);
    else if (kind === 'buy') { this.tone('triangle', 620, 620, 0.08, 0.2); this.tone('triangle', 930, 930, 0.12, 0.18, 0.07); }
    else if (kind === 'merge') [392, 523, 784].forEach((f, i) => this.tone('square', f, f, 0.16, 0.08, i * 0.06));
    else if (kind === 'deny') this.tone('square', 150, 120, 0.14, 0.12);
    else if (kind === 'clear') [392, 494, 587].forEach((f, i) => this.tone('triangle', f, f, 0.35, 0.2, i * 0.11));
    else if (kind === 'win') [392, 494, 587, 784, 988].forEach((f, i) => this.tone('triangle', f, f, 0.7, 0.22, i * 0.14));
    else [330, 262, 196, 131].forEach((f, i) => this.tone('triangle', f, f * 0.97, 0.55, 0.24, i * 0.18));
  }

  /** 八度音階琶音＋低音鼓的簡單序列器；提前 0.3 秒排程，主執行緒卡頓也不會斷拍。 */
  private schedule(): void {
    const c = this.ctx;
    if (!c || c.state !== 'running' || !this.musicOn) return;
    const beat = this.intensity === 2 ? 0.2 : this.intensity === 1 ? 0.24 : 0.36;
    if (this.nextStep < c.currentTime) this.nextStep = c.currentTime + 0.05;
    const roots = [110, 98, 130.8, 87.3];
    const arp = [0, 7, 12, 15, 19, 15, 12, 7];
    while (this.nextStep < c.currentTime + 0.3) {
      const at = this.nextStep - c.currentTime;
      const i = this.step % 8;
      const root = roots[Math.floor(this.step / 16) % 4]!;
      if (i === 0) this.tone('triangle', root, root, beat * 7, 0.5, at, this.music);
      if (this.step % 3 !== 1) {
        const f = root * 2 * 2 ** (arp[i]! / 12);
        this.tone('sine', f, f, beat * 2.4, 0.3, at, this.music);
      }
      if (this.intensity > 0) {
        if (i % 4 === 0) this.tone('sine', 130, 42, 0.16, 0.9, at, this.music);
        if (i % 2 === 1) this.hiss(7000, 0.04, 0.16, 'highpass', at, this.music);
        if (this.intensity === 2 && i % 2 === 0) this.tone('sawtooth', root / 2, root / 2, beat, 0.32, at, this.music);
      }
      this.nextStep += beat;
      this.step++;
    }
  }
}

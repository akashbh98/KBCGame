"use client";

/**
 * Tiny synthesized soundboard built on the Web Audio API.
 * No audio files are shipped: every cue is generated on the fly.
 */
type Listener = (s: { muted: boolean; suspense: boolean }) => void;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private suspenseNodes: { stop: () => void } | null = null;
  muted = false;
  suspense = false;
  private listeners = new Set<Listener>();

  constructor() {
    if (typeof window !== "undefined") {
      this.muted = window.localStorage.getItem("kbc-muted") === "1";
    }
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit() {
    this.listeners.forEach((l) => l({ muted: this.muted, suspense: this.suspense }));
  }

  private ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.6;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  setMuted(m: boolean) {
    this.muted = m;
    window.localStorage.setItem("kbc-muted", m ? "1" : "0");
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.6, this.ctx.currentTime, 0.05);
    this.emit();
  }

  toggleMute() {
    this.ensure();
    this.setMuted(!this.muted);
  }

  private tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", vol = 0.3, endFreq?: number) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private noise(start: number, dur: number, from: number, to: number, vol = 0.25) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + start;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 2;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + dur);
  }

  /** Call from a user gesture to unlock audio on iOS/Chrome. */
  unlock() {
    this.ensure();
  }

  lock() {
    this.tone(196, 0, 0.35, "sawtooth", 0.18);
    this.tone(147, 0.18, 0.6, "sawtooth", 0.18);
    this.tone(98, 0.18, 0.8, "sine", 0.3);
  }

  correct() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this.tone(f, i * 0.12, 0.5, "triangle", 0.28));
    this.tone(1046.5, 0.5, 1.0, "sine", 0.2);
    this.tone(1318.5, 0.5, 1.0, "sine", 0.12);
  }

  wrong() {
    this.tone(110, 0, 0.9, "sawtooth", 0.25);
    this.tone(103, 0, 0.9, "square", 0.12);
    this.tone(82, 0.3, 0.8, "sawtooth", 0.18);
  }

  tick() {
    this.tone(1200, 0, 0.04, "square", 0.08);
  }

  timeUp() {
    [880, 660, 440].forEach((f, i) => this.tone(f, i * 0.18, 0.25, "square", 0.15));
  }

  whoosh() {
    this.noise(0, 0.6, 400, 4000, 0.35);
    this.tone(600, 0.1, 0.3, "sine", 0.15, 200);
  }

  flip() {
    this.noise(0, 0.35, 3000, 500, 0.3);
    this.tone(400, 0, 0.3, "triangle", 0.15, 900);
  }

  chime() {
    // Two bright bells, payment-success style.
    this.tone(1318.5, 0, 0.6, "sine", 0.3);
    this.tone(2637, 0, 0.3, "sine", 0.06);
    this.tone(1760, 0.16, 0.9, "sine", 0.3);
    this.tone(3520, 0.16, 0.4, "sine", 0.05);
  }

  fanfare() {
    const seq: [number, number, number][] = [
      [392, 0, 0.18], [392, 0.18, 0.18], [392, 0.36, 0.18], [523.25, 0.54, 0.7],
      [659.25, 0.9, 0.25], [587.33, 1.15, 0.25], [783.99, 1.4, 1.1],
    ];
    seq.forEach(([f, s, d]) => {
      this.tone(f, s, d, "sawtooth", 0.12);
      this.tone(f * 2, s, d, "triangle", 0.1);
    });
  }

  join() {
    this.tone(880, 0, 0.12, "triangle", 0.2);
    this.tone(1320, 0.08, 0.2, "triangle", 0.15);
  }

  setSuspense(on: boolean) {
    this.suspense = on;
    if (on) this.startSuspense();
    else this.stopSuspense();
    this.emit();
  }

  toggleSuspense() {
    this.setSuspense(!this.suspense);
  }

  private startSuspense() {
    const ctx = this.ensure();
    if (!ctx || !this.master || this.suspenseNodes) return;
    const out = ctx.createGain();
    out.gain.value = 0.0001;
    out.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 1.5);
    out.connect(this.master);

    const drones = [55, 82.41, 110.5].map((f, i) => {
      const o = ctx.createOscillator();
      o.type = i === 2 ? "triangle" : "sine";
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = i === 2 ? 0.05 : 0.12;
      o.connect(g).connect(out);
      o.start();
      return o;
    });
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.25;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.15;
    lfo.connect(lfoGain).connect(out.gain);
    lfo.start();

    // Heartbeat pulses.
    let beat = 0;
    const id = window.setInterval(() => {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const pulse = (delay: number, v: number) => {
        const o = this.ctx!.createOscillator();
        const g = this.ctx!.createGain();
        o.frequency.setValueAtTime(70, t + delay);
        o.frequency.exponentialRampToValueAtTime(40, t + delay + 0.15);
        g.gain.setValueAtTime(0.0001, t + delay);
        g.gain.exponentialRampToValueAtTime(v, t + delay + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + delay + 0.2);
        o.connect(g).connect(out);
        o.start(t + delay);
        o.stop(t + delay + 0.25);
      };
      pulse(0, 0.5);
      pulse(0.22, 0.35);
      beat++;
      if (beat % 4 === 0) this.tone(1975, 0.5, 0.4, "sine", 0.02);
    }, 1100);

    this.suspenseNodes = {
      stop: () => {
        window.clearInterval(id);
        const now = ctx.currentTime;
        out.gain.cancelScheduledValues(now);
        out.gain.setTargetAtTime(0.0001, now, 0.2);
        window.setTimeout(() => {
          drones.forEach((d) => d.stop());
          lfo.stop();
          out.disconnect();
        }, 900);
      },
    };
  }

  private stopSuspense() {
    this.suspenseNodes?.stop();
    this.suspenseNodes = null;
  }
}

let engine: SoundEngine | null = null;

export function sfx(): SoundEngine {
  if (!engine) engine = new SoundEngine();
  return engine;
}

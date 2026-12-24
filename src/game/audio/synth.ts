import { SONGS, type Song } from "./songs";

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const degree = (s: Song, d: number) => { const i = d - 1; return s.root + s.scale[((i % 7) + 7) % 7] + 12 * Math.floor(i / 7); };

/** A four-voice chiptune sequencer and effects board. There are no audio files on this site. */
export class Synth {
  private ac: AudioContext | null = null;
  private music!: GainNode; private sfx!: GainNode; private tone!: BiquadFilterNode; private master!: GainNode;
  private noise!: AudioBuffer; private waves = new Map<number, PeriodicWave>();
  private song: Song | null = null; private name = ""; private step = 0; private next = 0;
  private last: Record<string, number> = {};
  private rate = 1; private timer = 0;
  intensity = 0;
  musicVol = 0.7; sfxVol = 0.8;

  /** Browsers only allow sound after a gesture, so call this from one. */
  unlock() {
    if (this.ac) { if (this.ac.state !== "running") void this.ac.resume(); return; }
    try { this.ac = new AudioContext({ latencyHint: "interactive" }); } catch { return; }
    const ac = this.ac, comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 5;
    this.master = ac.createGain(); this.master.gain.value = 0.75;
    this.music = ac.createGain(); this.sfx = ac.createGain();
    this.tone = ac.createBiquadFilter(); this.tone.type = "lowpass"; this.tone.frequency.value = 14000;
    this.music.connect(this.tone).connect(this.master); this.sfx.connect(this.master);
    this.master.connect(comp).connect(ac.destination);
    this.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0, v = 0; i < d.length; i++) { if (i % 3 === 0) v = Math.random() * 2 - 1; d[i] = v; }
    this.volumes();
    this.timer = window.setInterval(() => this.pump(), 40);
    if (this.name) { const n = this.name; this.name = ""; this.play(n); }
  }
  volumes(m = this.musicVol, s = this.sfxVol) {
    this.musicVol = m; this.sfxVol = s;
    if (!this.ac) return;
    this.music.gain.setTargetAtTime(m * 0.42, this.ac.currentTime, 0.05);
    this.sfx.gain.setTargetAtTime(s * 0.6, this.ac.currentTime, 0.05);
  }
  close() { clearInterval(this.timer); void this.ac?.close(); this.ac = null; this.name = ""; }
  suspend() { if (this.ac?.state === "running") void this.ac.suspend(); }
  resume() { if (this.ac?.state === "suspended") void this.ac.resume(); }

  play(name: string) {
    if (name === this.name) return;
    this.name = name; this.song = SONGS[name] ?? null; this.step = 0;
    if (this.ac) this.next = this.ac.currentTime + 0.12;
  }
  /** Muffles the band, for pause menus and near-death. */
  muffle(on: boolean) { if (this.ac) this.tone.frequency.setTargetAtTime(on ? 520 : 14000, this.ac.currentTime, on ? 0.04 : 0.18); }
  /** Tape-slows the tempo while rewinding. */
  drag(on: boolean) { this.rate = on ? 0.45 : 1; this.muffle(on); }

  private pulse(duty: number): PeriodicWave {
    let w = this.waves.get(duty);
    if (!w) {
      const n = 32, re = new Float32Array(n), im = new Float32Array(n);
      for (let k = 1; k < n; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
      w = this.ac!.createPeriodicWave(re, im); this.waves.set(duty, w);
    }
    return w;
  }
  private voice(out: AudioNode, t: number, f: number, len: number, g: number, wave: number | OscillatorType, o: { to?: number; vib?: boolean; attack?: number } = {}) {
    const ac = this.ac!, osc = ac.createOscillator(), amp = ac.createGain();
    if (typeof wave === "number") osc.setPeriodicWave(this.pulse(wave)); else osc.type = wave;
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + len);
    if (o.vib && len > 0.25) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.011, t + 0.3); l.connect(lg).connect(osc.frequency); l.start(t); l.stop(t + len); }
    amp.gain.setValueAtTime(0.0001, t); amp.gain.linearRampToValueAtTime(g, t + (o.attack ?? 0.004));
    amp.gain.exponentialRampToValueAtTime(0.0008, t + len);
    osc.connect(amp).connect(out); osc.start(t); osc.stop(t + len + 0.02);
  }
  private hiss(out: AudioNode, t: number, len: number, g: number, f: number, type: BiquadFilterType = "bandpass", to?: number) {
    const ac = this.ac!, s = ac.createBufferSource(), q = ac.createBiquadFilter(), amp = ac.createGain();
    s.buffer = this.noise; s.loop = true; q.type = type; q.frequency.setValueAtTime(f, t); if (to) q.frequency.exponentialRampToValueAtTime(to, t + len);
    amp.gain.setValueAtTime(g, t); amp.gain.exponentialRampToValueAtTime(0.0008, t + len);
    s.connect(q).connect(amp).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
  }

  private pump() {
    const ac = this.ac!, s = this.song;
    if (!s || ac.state !== "running") return;
    if (this.next < ac.currentTime - 0.3) this.next = ac.currentTime + 0.05;
    while (this.next < ac.currentTime + 0.16) { this.note(s, this.next); this.next += 60 / s.bpm / (s.steps === 12 ? 3 : 4) / this.rate; this.step++; }
  }
  private note(s: Song, t: number) {
    const bar = Math.floor(this.step / s.steps), i = this.step % s.steps, ch = s.chords[bar % s.chords.length], u = 60 / s.bpm / (s.steps === 12 ? 3 : 4);
    const at = (row: string) => parseInt(row[i], 16);
    const lead = s.lead[bar % s.lead.length], full = bar % 16 >= 8 || this.intensity > 0;
    if (/[1-9a-f]/.test(lead[i])) {
      let n = 1; while (i + n < s.steps && lead[i + n] === ".") n++;
      const f = hz(degree(s, at(lead)) + 12);
      this.voice(this.music, t, f, u * n * 1.1, 0.17, s.duty, { vib: true });
      if (full) this.voice(this.music, t + u * 1.5, f * 1.003, u * n, 0.05, s.duty);
    }
    if (s.bass[i] !== "-") this.voice(this.music, t, hz(degree(s, at(s.bass) + ch - 1) - 12), u * 1.7, 0.34, "triangle");
    if (s.bass[i] !== "-" && full) this.voice(this.music, t, hz(degree(s, at(s.bass) + ch - 1) - 12), u * 0.9, 0.07, 0.5);
    if (s.arp[i] !== "-" && full) this.voice(this.music, t, hz(degree(s, at(s.arp) + ch - 1) + 12), u * 0.9, 0.055, 0.125);
    if (s.kick[i] === "x") this.voice(this.music, t, 150, 0.13, 0.55, "sine", { to: 42 });
    if (s.snare[i] === "x") this.hiss(this.music, t, 0.12, 0.3, 1900, "highpass");
    if (s.hat[i] === "x") this.hiss(this.music, t, 0.03, 0.09, 7500, "highpass");
  }

  /** Effects. Throttled by name so forty simultaneous hits don't clip. */
  fx(n: string, v = 0) {
    const ac = this.ac;
    if (!ac || ac.state !== "running") return;
    const t = ac.currentTime, gap: Record<string, number> = { shot: 0.07, spark: 0.05, bit: 0.03, graze: 0.05, kill: 0.03, enemyFire: 0.08, type: 0.03 };
    if (t - (this.last[n] ?? -1) < (gap[n] ?? 0.02)) return;
    this.last[n] = t;
    const o = this.sfx, V = (f: number, len: number, g: number, w: number | OscillatorType, to?: number, d = 0) => this.voice(o, t + d, f, len, g, w, { to });
    const N = (len: number, g: number, f: number, type: BiquadFilterType = "bandpass", to?: number, d = 0) => this.hiss(o, t + d, len, g, f, type, to);
    switch (n) {
      case "shot": V(1150, 0.07, 0.07, 0.25, 260); break;
      case "missile": N(0.25, 0.12, 700, "bandpass", 2600); break;
      case "spark": V(2300, 0.025, 0.035, 0.125, 1500); break;
      case "enemyFire": V(520, 0.08, 0.05, 0.5, 250); break;
      case "kill": N(0.2, 0.32, 2400, "lowpass", 180); V(380, 0.16, 0.16, 0.5, 60); break;
      case "bigkill": N(0.45, 0.5, 1800, "lowpass", 90); V(210, 0.4, 0.3, "square", 34); break;
      case "bit": V(1250 + Math.min(12, v) * 70, 0.06, 0.055, 0.25); V(1870 + Math.min(12, v) * 70, 0.07, 0.045, 0.25, undefined, 0.035); break;
      case "graze": V(3100, 0.03, 0.045, "triangle", 3900); break;
      case "power": [0, 4, 7, 12, 16].forEach((k, i) => V(hz(69 + k), 0.13, 0.13, 0.25, undefined, i * 0.045)); break;
      case "cell": [12, 19, 24].forEach((k, i) => V(hz(69 + k), 0.16, 0.12, 0.125, undefined, i * 0.07)); break;
      case "chain": [0, 7].forEach((k, i) => V(hz(76 + k + Math.min(12, v)), 0.09, 0.09, 0.25, undefined, i * 0.05)); break;
      case "crit": V(880, 0.4, 0.3, "sawtooth", 70); N(0.3, 0.3, 3000, "highpass"); break;
      case "hurt": N(0.6, 0.6, 2600, "lowpass", 70); V(300, 0.5, 0.35, "sawtooth", 38); break;
      case "death": for (let i = 0; i < 6; i++) N(0.6, 0.5, 2200 - i * 260, "lowpass", 60, i * 0.13); V(440, 1.5, 0.3, "sawtooth", 28); break;
      case "rewind": for (let i = 0; i < 12; i++) V(300 + i * 130, 0.07, 0.08, 0.125, 500 + i * 150, i * 0.055); N(0.75, 0.2, 900, "bandpass", 5200); break;
      case "rewindEnd": V(140, 0.22, 0.4, "sine", 50); V(1320, 0.18, 0.12, 0.25); break;
      case "warning": for (let i = 0; i < 4; i++) { V(622, 0.24, 0.16, 0.5, 600, i * 0.52); V(466, 0.24, 0.16, 0.5, 450, 0.26 + i * 0.52); } break;
      case "beam": V(180, 0.7, 0.16, "sawtooth", 1500); N(0.45, 0.3, 1100, "bandpass", 500, 0.74); break;
      case "bossPhase": N(0.9, 0.6, 3000, "lowpass", 60); V(700, 0.7, 0.2, "sawtooth", 50); break;
      case "bossDead": for (let i = 0; i < 9; i++) N(0.9, 0.5, 2600 - i * 220, "lowpass", 50, i * 0.09); V(90, 1.6, 0.6, "sine", 25); break;
      case "clear": [0, 4, 7, 12, 7, 12, 16, 19, 24].forEach((k, i) => V(hz(64 + k), i > 7 ? 0.7 : 0.14, 0.17, 0.25, undefined, i * 0.1)); break;
      case "over": [12, 10, 8, 7, 5, 3, 0].forEach((k, i) => V(hz(52 + k), i > 5 ? 1.2 : 0.22, 0.17, 0.25, undefined, i * 0.19)); break;
      case "move": V(660, 0.035, 0.06, 0.25); break;
      case "ok": V(660, 0.06, 0.1, 0.25); V(990, 0.12, 0.1, 0.25, undefined, 0.06); break;
      case "start": [0, 7, 12, 19, 24].forEach((k, i) => V(hz(57 + k), 0.2, 0.14, 0.25, undefined, i * 0.06)); N(0.9, 0.16, 400, "bandpass", 6000); break;
    }
  }
}

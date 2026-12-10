import type { PieceSymbol } from 'chess.js';

/**
 * 100% procedural Web Audio API sound engine for 3Dchess.
 * Every chess piece has its own expressive signature sound when touched or moved:
 * - Pawn (p): crisp soldierly marching footsteps ("pas net et soldatesque")
 * - Knight (n): proud horse whinny + hoof clops ("hennit")
 * - Rook (r): heavy stone grinding + masonry bricks clacking back into place
 * - Bishop (b): comical idiot laugh + playful head slap + faint jester bell
 * - King (k): deep muffled sovereign growl + subtle golden crown clink
 * - Queen (q): sensual breathy velvet sigh + silken wind rustling her gown
 */
class ChessAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private masterVolume = 0.78;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private createMaster(ctx: AudioContext): GainNode {
    const g = ctx.createGain();
    g.gain.value = this.masterVolume;
    g.connect(ctx.destination);
    return g;
  }

  public playPieceReaction(piece: PieceSymbol, context: 'touch' | 'move' = 'touch'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    switch (piece) {
      case 'p':
        this.playPawnMarch(ctx, context === 'move' ? 3 : 2);
        break;
      case 'n':
        this.playKnightWhinny(ctx, context === 'move');
        break;
      case 'r':
        this.playRookStoneBricks(ctx, context === 'move');
        break;
      case 'b':
        this.playBishopGoofyLaugh(ctx);
        break;
      case 'k':
        this.playKingGrowl(ctx);
        break;
      case 'q':
        this.playQueenSensualWind(ctx);
        break;
    }
  }

  /**
   * Pawn: crisp, soldierly marching boots ("pas net et soldatesque")
   */
  private playPawnMarch(ctx: AudioContext, steps: number): void {
    const master = this.createMaster(ctx);
    const now = ctx.currentTime;
    const stepInterval = 0.145;

    for (let i = 0; i < steps; i++) {
      const t = now + i * stepInterval;
      const isHeelClick = i === steps - 1;

      // Crisp sole thud
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isHeelClick ? 190 : 155, t);
      osc.frequency.exponentialRampToValueAtTime(52, t + 0.065);
      oscGain.gain.setValueAtTime(0.001, t);
      oscGain.gain.linearRampToValueAtTime(isHeelClick ? 0.55 : 0.45, t + 0.004);
      oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(oscGain).connect(master);
      osc.start(t);
      osc.stop(t + 0.085);

      // Sharp snappy boot-heel click (filtered transient noise)
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(isHeelClick ? 2400 : 1650, t);
        bp.Q.value = 3.2;

        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.001, t);
        nGain.gain.linearRampToValueAtTime(isHeelClick ? 0.65 : 0.42, t + 0.003);
        nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.042);

        src.connect(bp).connect(nGain).connect(master);
        src.start(t, Math.random() * 0.5, 0.055);
      }
    }
  }

  /**
   * Knight: expressive horse whinny ("hennit") + hoof clops when moving
   */
  private playKnightWhinny(ctx: AudioContext, withHooves: boolean): void {
    const master = this.createMaster(ctx);
    const now = ctx.currentTime;

    // Vocal cord source (rich sawtooth + formant filters)
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.28);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.52);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.72);

    // Classic horse whinny rapid pitch vibrato (20-26 Hz)
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vib.frequency.setValueAtTime(21, now);
    vib.frequency.linearRampToValueAtTime(27, now + 0.45);
    vibGain.gain.setValueAtTime(42, now);
    vibGain.gain.linearRampToValueAtTime(68, now + 0.35);
    vibGain.gain.exponentialRampToValueAtTime(14, now + 0.72);
    vib.connect(vibGain).connect(osc.frequency);

    // Dual nasal horse formants
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(1150, now);
    f1.frequency.exponentialRampToValueAtTime(1850, now + 0.16);
    f1.frequency.exponentialRampToValueAtTime(920, now + 0.72);
    f1.Q.value = 5.5;

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.setValueAtTime(2400, now);
    f2.frequency.exponentialRampToValueAtTime(3100, now + 0.2);
    f2.frequency.exponentialRampToValueAtTime(1750, now + 0.72);
    f2.Q.value = 6.0;

    // Amplitude tremolo matching whinny cadence
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.001, now);
    amp.gain.linearRampToValueAtTime(0.32, now + 0.06);
    amp.gain.setValueAtTime(0.29, now + 0.24);
    amp.gain.linearRampToValueAtTime(0.24, now + 0.46);
    amp.gain.exponentialRampToValueAtTime(0.001, now + 0.76);

    const ampLfo = ctx.createOscillator();
    const ampLfoGain = ctx.createGain();
    ampLfo.frequency.value = 22;
    ampLfoGain.gain.value = 0.07;
    ampLfo.connect(ampLfoGain).connect(amp.gain);

    osc.connect(f1).connect(amp);
    osc.connect(f2).connect(amp);
    amp.connect(master);

    osc.start(now);
    vib.start(now);
    ampLfo.start(now);
    osc.stop(now + 0.78);
    vib.stop(now + 0.78);
    ampLfo.stop(now + 0.78);

    // Breathy horse snort burst
    if (this.noiseBuffer) {
      const snort = ctx.createBufferSource();
      snort.buffer = this.noiseBuffer;
      const snortFilter = ctx.createBiquadFilter();
      snortFilter.type = 'bandpass';
      snortFilter.frequency.setValueAtTime(1400, now);
      snortFilter.Q.value = 2.0;
      const snortGain = ctx.createGain();
      snortGain.gain.setValueAtTime(0.001, now);
      snortGain.gain.linearRampToValueAtTime(0.14, now + 0.05);
      snortGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      snort.connect(snortFilter).connect(snortGain).connect(master);
      snort.start(now, 0.1, 0.3);
    }

    // Optional hoof clop-clop
    if (withHooves) {
      [0.42, 0.56].forEach((offset, idx) => {
        const t = now + offset;
        const hoof = ctx.createOscillator();
        const hg = ctx.createGain();
        hoof.type = 'triangle';
        hoof.frequency.setValueAtTime(idx === 0 ? 310 : 250, t);
        hoof.frequency.exponentialRampToValueAtTime(115, t + 0.045);
        hg.gain.setValueAtTime(0.001, t);
        hg.gain.linearRampToValueAtTime(0.32, t + 0.003);
        hg.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
        hoof.connect(hg).connect(master);
        hoof.start(t);
        hoof.stop(t + 0.06);
      });
    }
  }

  /**
   * Rook: heavy stone rumble + masonry bricks shifting and clacking back into place
   */
  private playRookStoneBricks(ctx: AudioContext, prolonged: boolean): void {
    const master = this.createMaster(ctx);
    const now = ctx.currentTime;
    const dur = prolonged ? 0.85 : 0.65;

    // Low stone scraping rumble
    if (this.noiseBuffer) {
      const rumble = ctx.createBufferSource();
      rumble.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(240, now);
      lp.frequency.linearRampToValueAtTime(140, now + dur);

      const rg = ctx.createGain();
      rg.gain.setValueAtTime(0.001, now);
      rg.gain.linearRampToValueAtTime(0.45, now + 0.08);
      rg.gain.linearRampToValueAtTime(0.32, now + dur * 0.65);
      rg.gain.exponentialRampToValueAtTime(0.001, now + dur);

      rumble.connect(lp).connect(rg).connect(master);
      rumble.start(now, 0.2, dur + 0.05);
    }

    // Staggered stone brick clacks (lifting and snapping back into place)
    const clackTimes = [0.08, 0.19, 0.34, 0.46, 0.56];
    clackTimes.forEach((offset, idx) => {
      const t = now + offset;
      const settling = idx >= 3;

      const stoneOsc = ctx.createOscillator();
      stoneOsc.type = 'triangle';
      const baseFreq = settling ? 220 + idx * 35 : 340 + idx * 55;
      stoneOsc.frequency.setValueAtTime(baseFreq, t);
      stoneOsc.frequency.exponentialRampToValueAtTime(baseFreq * 0.48, t + 0.055);

      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.001, t);
      sg.gain.linearRampToValueAtTime(settling ? 0.34 : 0.22, t + 0.003);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.065);

      stoneOsc.connect(sg).connect(master);
      stoneOsc.start(t);
      stoneOsc.stop(t + 0.07);

      // Dry mineral grit knock
      if (this.noiseBuffer) {
        const knock = ctx.createBufferSource();
        knock.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = settling ? 980 : 1480;
        bp.Q.value = 3.5;
        const kg = ctx.createGain();
        kg.gain.setValueAtTime(0.001, t);
        kg.gain.linearRampToValueAtTime(0.32, t + 0.002);
        kg.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
        knock.connect(bp).connect(kg).connect(master);
        knock.start(t, Math.random() * 0.8, 0.045);
      }
    });
  }

  /**
   * Bishop (Fou): playful head slap + goofy comical idiot laugh + subtle jester bell
   */
  private playBishopGoofyLaugh(ctx: AudioContext): void {
    const master = this.createMaster(ctx);
    const now = ctx.currentTime;

    // 1. Playful slap on the head ("paf!")
    const slapOsc = ctx.createOscillator();
    const slapGain = ctx.createGain();
    slapOsc.type = 'sine';
    slapOsc.frequency.setValueAtTime(420, now);
    slapOsc.frequency.exponentialRampToValueAtTime(140, now + 0.055);
    slapGain.gain.setValueAtTime(0.001, now);
    slapGain.gain.linearRampToValueAtTime(0.38, now + 0.004);
    slapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    slapOsc.connect(slapGain).connect(master);
    slapOsc.start(now);
    slapOsc.stop(now + 0.07);

    // 2. Comical goofy nasal laugh syllables ("hyuk-he-he-ha-hyuk!")
    const syllables = [
      { t: 0.07, f0: 270, f1: 350, formant: 1250, dur: 0.09 },
      { t: 0.18, f0: 330, f1: 280, formant: 1520, dur: 0.085 },
      { t: 0.28, f0: 365, f1: 310, formant: 1680, dur: 0.085 },
      { t: 0.39, f0: 295, f1: 380, formant: 1380, dur: 0.1 },
      { t: 0.51, f0: 245, f1: 210, formant: 1120, dur: 0.11 },
    ];

    syllables.forEach((s) => {
      const start = now + s.t;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(s.f0, start);
      osc.frequency.linearRampToValueAtTime(s.f1, start + s.dur);

      const nasal = ctx.createBiquadFilter();
      nasal.type = 'bandpass';
      nasal.frequency.setValueAtTime(s.formant, start);
      nasal.Q.value = 6.5;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.34, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, start + s.dur);

      osc.connect(nasal).connect(g).connect(master);
      osc.start(start);
      osc.stop(start + s.dur + 0.015);
    });

    // 3. Delicate jester cap bell jingle
    [0.06, 0.26, 0.45].forEach((offset, i) => {
      const t = now + offset;
      const bell = ctx.createOscillator();
      bell.type = 'sine';
      bell.frequency.value = 3400 + i * 420;
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.001, t);
      bg.gain.linearRampToValueAtTime(0.065, t + 0.005);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      bell.connect(bg).connect(master);
      bell.start(t);
      bell.stop(t + 0.13);
    });
  }

  /**
   * King: deep muffled sovereign growl ("grognement sourd") + golden crown clink
   */
  private playKingGrowl(ctx: AudioContext): void {
    const master = this.createMaster(ctx);
    const now = ctx.currentTime;

    // Deep resonant vocal growl
    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(98, now);
    osc1.frequency.linearRampToValueAtTime(84, now + 0.25);
    osc1.frequency.exponentialRampToValueAtTime(64, now + 0.68);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(49, now);
    osc2.frequency.exponentialRampToValueAtTime(34, now + 0.68);

    // Subtle vocal rasp / growl roughness
    const grit = ctx.createOscillator();
    const gritGain = ctx.createGain();
    grit.frequency.value = 28;
    gritGain.gain.value = 9;
    grit.connect(gritGain).connect(osc1.frequency);

    // Muffled dark low-pass formant
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, now);
    lp.frequency.linearRampToValueAtTime(210, now + 0.68);
    lp.Q.value = 3.8;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.48, now + 0.09);
    g.gain.setValueAtTime(0.44, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

    osc1.connect(lp);
    osc2.connect(lp);
    lp.connect(g).connect(master);

    osc1.start(now);
    osc2.start(now);
    grit.start(now);
    osc1.stop(now + 0.75);
    osc2.stop(now + 0.75);
    grit.stop(now + 0.75);

    // Subtle metallic golden crown tilt clink
    [0.18, 0.46].forEach((offset, idx) => {
      const t = now + offset;
      const clink = ctx.createOscillator();
      clink.type = 'sine';
      clink.frequency.value = idx === 0 ? 1820 : 1490;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.001, t);
      cg.gain.linearRampToValueAtTime(0.055, t + 0.004);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      clink.connect(cg).connect(master);
      clink.start(t);
      clink.stop(t + 0.15);
    });
  }

  /**
   * Queen: sensual breathy velvet sigh + silken wind rustling her gown
   */
  private playQueenSensualWind(ctx: AudioContext): void {
    const master = this.createMaster(ctx);
    const now = ctx.currentTime;

    // 1. Warm sensual breathy vocal sigh ("mmh~ah")
    const voice = ctx.createOscillator();
    voice.type = 'triangle';
    voice.frequency.setValueAtTime(248, now);
    voice.frequency.exponentialRampToValueAtTime(302, now + 0.24);
    voice.frequency.exponentialRampToValueAtTime(218, now + 0.88);

    const harmonic = ctx.createOscillator();
    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(496, now);
    harmonic.frequency.exponentialRampToValueAtTime(604, now + 0.24);
    harmonic.frequency.exponentialRampToValueAtTime(436, now + 0.88);

    // Gentle sensual vibrato
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vib.frequency.value = 5.4;
    vibGain.gain.value = 5.5;
    vib.connect(vibGain).connect(voice.frequency);

    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(480, now);
    f1.frequency.linearRampToValueAtTime(760, now + 0.3);
    f1.frequency.linearRampToValueAtTime(520, now + 0.9);
    f1.Q.value = 3.2;

    const vg = ctx.createGain();
    vg.gain.setValueAtTime(0.001, now);
    vg.gain.linearRampToValueAtTime(0.24, now + 0.18);
    vg.gain.setValueAtTime(0.21, now + 0.45);
    vg.gain.exponentialRampToValueAtTime(0.001, now + 0.94);

    voice.connect(f1);
    harmonic.connect(f1);
    f1.connect(vg).connect(master);

    voice.start(now);
    harmonic.start(now);
    vib.start(now);
    voice.stop(now + 0.96);
    harmonic.stop(now + 0.96);
    vib.stop(now + 0.96);

    // 2. Silky wind swirling her dress + airy breath
    if (this.noiseBuffer) {
      const wind = ctx.createBufferSource();
      wind.buffer = this.noiseBuffer;

      const wf = ctx.createBiquadFilter();
      wf.type = 'bandpass';
      wf.frequency.setValueAtTime(620, now);
      wf.frequency.exponentialRampToValueAtTime(1650, now + 0.36);
      wf.frequency.exponentialRampToValueAtTime(740, now + 0.95);
      wf.Q.value = 2.4;

      const wg = ctx.createGain();
      wg.gain.setValueAtTime(0.001, now);
      wg.gain.linearRampToValueAtTime(0.16, now + 0.25);
      wg.gain.exponentialRampToValueAtTime(0.001, now + 0.98);

      wind.connect(wf).connect(wg).connect(master);
      wind.start(now, 0.3, 1.05);
    }
  }

  public playCaptureImpact(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const master = this.createMaster(ctx);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.45, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g).connect(master);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playCheckAlert(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const master = this.createMaster(ctx);
    const now = ctx.currentTime;

    [523.25, 622.25].forEach((freq, i) => {
      const t = now + i * 0.12;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g).connect(master);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playGameOverFanfare(victory: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const master = this.createMaster(ctx);
    const now = ctx.currentTime;
    const notes = victory ? [392, 493.88, 587.33, 783.99] : [392, 349.23, 311.13, 261.63];

    notes.forEach((freq, i) => {
      const t = now + i * 0.13;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.2, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(g).connect(master);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }
}

export const chessAudio = new ChessAudioEngine();

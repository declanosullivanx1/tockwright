/**
 * Parametric Dual-Biquad Fallback Synthesis Voice Pool
 * UUIDv7: 019b5bfb-7d80-7000-8000-000000000017
 * SemVer: 10.0.0
 * Timestamp: 2026-12-26T12:10:00Z
 */

const POOL_SIZE = 16;

export class FallbackVoicePool {
  constructor(audioCtx, destinationNode) {
    this.audioCtx = audioCtx;
    this.destinationNode = destinationNode;
    this.pool = [];
    this.cursor = 0;
    this.initPool();
  }

  initPool() {
    for (let i = 0; i < POOL_SIZE; i++) {
      const voiceGain = this.audioCtx.createGain();
      voiceGain.gain.setValueAtTime(0.0, this.audioCtx.currentTime);

      const filter1 = this.audioCtx.createBiquadFilter();
      filter1.type = 'bandpass';
      filter1.frequency.setValueAtTime(900.0, this.audioCtx.currentTime);
      filter1.Q.setValueAtTime(22.0, this.audioCtx.currentTime);

      const filter2 = this.audioCtx.createBiquadFilter();
      filter2.type = 'bandpass';
      filter2.frequency.setValueAtTime(2150.0, this.audioCtx.currentTime);
      filter2.Q.setValueAtTime(28.0, this.audioCtx.currentTime);

      filter1.connect(voiceGain);
      filter2.connect(voiceGain);
      voiceGain.connect(this.destinationNode);

      this.pool.push({
        id: i,
        voiceGain,
        filter1,
        filter2,
        activeOscillator: null
      });
    }
  }

  schedulePulse(time, frequency, gainLinear, decayMs = 45.0) {
    const voice = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % POOL_SIZE;

    if (voice.activeOscillator) {
      try {
        voice.activeOscillator.stop(time);
        voice.activeOscillator.disconnect();
      } catch {}
      voice.activeOscillator = null;
    }

    const safeFreq = Math.min(this.audioCtx.sampleRate * 0.45, Math.max(20.0, frequency));
    const safeGain = Math.min(1.0, Math.max(0.0001, gainLinear));
    const decaySec = Math.max(0.005, decayMs / 1000.0);

    voice.filter1.frequency.setValueAtTime(safeFreq, time);
    voice.filter2.frequency.setValueAtTime(Math.min(this.audioCtx.sampleRate * 0.45, safeFreq * 2.38), time);

    const env = voice.voiceGain.gain;
    env.cancelScheduledValues(time);
    env.setValueAtTime(0.0001, time);
    env.linearRampToValueAtTime(safeGain, time + 0.001);
    env.exponentialRampToValueAtTime(0.0001, time + decaySec);

    const osc = this.audioCtx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(safeFreq, time);
    osc.connect(voice.filter1);
    osc.connect(voice.filter2);

    osc.start(time);
    osc.stop(time + decaySec + 0.01);
    voice.activeOscillator = osc;
  }

  flush() {
    const now = this.audioCtx.currentTime;
    for (const voice of this.pool) {
      voice.voiceGain.gain.cancelScheduledValues(now);
      voice.voiceGain.gain.setValueAtTime(0.0, now);
      if (voice.activeOscillator) {
        try {
          voice.activeOscillator.stop(now);
          voice.activeOscillator.disconnect();
        } catch {}
        voice.activeOscillator = null;
      }
    }
  }
}

/**
 * AudioWorklet 3-Mode Modal Woodblock DSP Processor
 * UUIDv7: 019b5bfb-7d80-7000-8000-000000000015
 * SemVer: 10.0.0
 * Timestamp: 2026-12-26T12:10:00Z
 */

class WoodblockProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.sampleRate = 48000;
    this.queue = [];
    this.voices = [];
    this.maxPolyphony = 8;
    this.silenceThreshold = 0.0001;

    this.port.onmessage = (event) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'PULSE') {
        const payload = msg.payload;
        if (payload && typeof payload.timestamp === 'number') {
          this.queue.push({
            timestamp: payload.timestamp,
            frequency: Math.min(20000, Math.max(20, payload.frequency || 880)),
            gain: Math.min(1.0, Math.max(0.0, payload.gain ?? 0.75)),
            attackMs: Math.min(500, Math.max(0.1, payload.attackMs || 0.8)),
            decayMs: Math.min(5000, Math.max(1.0, payload.decayMs || 65.0)),
            accentLevel: payload.accentLevel || 1
          });
        }
      } else if (msg.type === 'FLUSH') {
        this.queue.length = 0;
        this.voices.length = 0;
      }
    };
  }

  calcBandpassCoeffs(f0, Q, sr) {
    const safeF0 = Math.min(sr * 0.45, Math.max(20.0, f0));
    const w0 = (2.0 * Math.PI * safeF0) / sr;
    const alpha = Math.sin(w0) / (2.0 * Math.max(0.001, Q));
    const a0 = 1.0 + alpha;
    return {
      b0: alpha / a0,
      b1: 0.0,
      b2: -alpha / a0,
      a1: (-2.0 * Math.cos(w0)) / a0,
      a2: (1.0 - alpha) / a0
    };
  }

  spawnVoice(offsetFrames, pulse) {
    if (this.voices.length >= this.maxPolyphony) this.voices.shift();

    const f0 = pulse.frequency;
    const sr = this.sampleRate;
    const decaySec = pulse.decayMs / 1000.0;

    this.voices.push({
      startFrame: offsetFrames,
      ageFrames: 0,
      gain: pulse.gain,
      impulseLengthFrames: Math.max(4, Math.floor((pulse.attackMs / 1000.0) * sr)),
      modes: [
        { coeffs: this.calcBandpassCoeffs(f0, 22.0, sr), x1: 0, x2: 0, y1: 0, y2: 0, amp: 1.0, decayTauSec: decaySec },
        { coeffs: this.calcBandpassCoeffs(f0 * 2.38, 28.0, sr), x1: 0, x2: 0, y1: 0, y2: 0, amp: 0.60, decayTauSec: decaySec * 0.49 },
        { coeffs: this.calcBandpassCoeffs(f0 * 5.90, 10.0, sr), x1: 0, x2: 0, y1: 0, y2: 0, amp: 0.35, decayTauSec: decaySec * 0.12 }
      ]
    });
  }

  process(inputs, outputs) {
    const output = outputs[0];
    if (!output || !output[0]) return true;
    const channelL = output[0];
    const channelR = output[1] || channelL;
    const blockSize = channelL.length;

    this.sampleRate = globalThis.sampleRate || 48000;
    const sr = this.sampleRate;
    const blockStartTime = currentFrame / sr;
    const blockEndTime = (currentFrame + blockSize) / sr;

    while (this.queue.length > 0 && this.queue[0].timestamp < blockEndTime) {
      const pulse = this.queue.shift();
      const offsetSeconds = Math.max(0.0, pulse.timestamp - blockStartTime);
      const offsetFrames = Math.min(blockSize - 1, Math.floor(offsetSeconds * sr));
      this.spawnVoice(offsetFrames, pulse);
    }

    channelL.fill(0.0);

    for (let v = this.voices.length - 1; v >= 0; v--) {
      const voice = this.voices[v];
      let active = false;

      for (let i = 0; i < blockSize; i++) {
        if (i < voice.startFrame) continue;

        const age = voice.ageFrames;
        const tSec = age / sr;

        let impulse = 0.0;
        if (age < voice.impulseLengthFrames) {
          impulse = (Math.random() * 2.0 - 1.0) * Math.cos((age / voice.impulseLengthFrames) * (Math.PI / 2.0));
        }

        let voiceSample = 0.0;
        for (let m = 0; m < voice.modes.length; m++) {
          const mode = voice.modes[m];
          const env = Math.exp(-tSec / mode.decayTauSec);
          if (env > this.silenceThreshold) {
            active = true;
            const x0 = impulse * mode.amp;
            const y0 = (mode.coeffs.b0 * x0) + (mode.coeffs.b1 * mode.x1) + (mode.coeffs.b2 * mode.x2)
                       - (mode.coeffs.a1 * mode.y1) - (mode.coeffs.a2 * mode.y2);
            mode.x2 = mode.x1;
            mode.x1 = x0;
            mode.y2 = mode.y1;
            mode.y1 = y0;
            voiceSample += y0 * env;
          }
        }

        channelL[i] += voiceSample * voice.gain;
        voice.ageFrames++;
      }

      if (!active && voice.ageFrames >= voice.impulseLengthFrames) {
        this.voices.splice(v, 1);
      }
    }

    for (let i = 0; i < blockSize; i++) {
      let s = channelL[i];
      if (s > 0.95) s = 0.95 + 0.05 * Math.tanh((s - 0.95) / 0.05);
      else if (s < -0.95) s = -0.95 + 0.05 * Math.tanh((s + 0.95) / 0.05);
      channelL[i] = s;
      if (output[1]) channelR[i] = s;
    }

    return true;
  }
}

registerProcessor('woodblock-processor', WoodblockProcessor);

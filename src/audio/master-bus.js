/**
 * Master Output Chain & DC-Strip / Limiter Bus
 * UUIDv7: 019b5bfb-7d80-7000-8000-000000000016
 * SemVer: 10.0.0
 * Timestamp: 2026-12-26T12:10:00Z
 */

export function createMasterBus(audioCtx, options = {}) {
  const hpfCutoff = options.hpfCutoffHz || 220.0;
  const limiterThreshold = options.limiterThresholdDb ?? -0.5;

  const inputNode = audioCtx.createGain();
  inputNode.gain.setValueAtTime(1.0, audioCtx.currentTime);

  const hpfNode = audioCtx.createBiquadFilter();
  hpfNode.type = 'highpass';
  hpfNode.frequency.setValueAtTime(hpfCutoff, audioCtx.currentTime);
  hpfNode.Q.setValueAtTime(Math.SQRT1_2, audioCtx.currentTime);

  const limiterNode = audioCtx.createDynamicsCompressor();
  limiterNode.threshold.setValueAtTime(limiterThreshold, audioCtx.currentTime);
  limiterNode.knee.setValueAtTime(0.0, audioCtx.currentTime);
  limiterNode.ratio.setValueAtTime(20.0, audioCtx.currentTime);
  limiterNode.attack.setValueAtTime(0.001, audioCtx.currentTime);
  limiterNode.release.setValueAtTime(0.05, audioCtx.currentTime);

  const outputNode = audioCtx.createGain();
  outputNode.gain.setValueAtTime(1.0, audioCtx.currentTime);

  inputNode.connect(hpfNode);
  hpfNode.connect(limiterNode);
  limiterNode.connect(outputNode);

  return {
    inputNode,
    hpfNode,
    limiterNode,
    outputNode,

    connectDestination(dest = audioCtx.destination) {
      outputNode.connect(dest);
    },

    setMasterVolume(gainLinear) {
      const clamped = Math.min(1.0, Math.max(0.0, Number.isFinite(gainLinear) ? gainLinear : 0.0));
      const now = audioCtx.currentTime;
      outputNode.gain.cancelScheduledValues(now);
      outputNode.gain.setValueAtTime(outputNode.gain.value, now);
      outputNode.gain.linearRampToValueAtTime(clamped, now + 0.015);
    },

    recomputeFilter(newSampleRate) {
      if (!Number.isFinite(newSampleRate) || newSampleRate <= 0) return;
      hpfNode.frequency.setValueAtTime(Math.min(newSampleRate * 0.45, hpfCutoff), audioCtx.currentTime);
    }
  };
}

export function simulateButterworthHPF(input, sampleRate, cutoffHz = 220.0) {
  const output = new Float32Array(input.length);
  const w0 = (2.0 * Math.PI * cutoffHz) / sampleRate;
  const alpha = Math.sin(w0) / (2.0 * Math.SQRT1_2);
  const cosw0 = Math.cos(w0);

  const b0 = (1.0 + cosw0) / 2.0;
  const b1 = -(1.0 + cosw0);
  const b2 = (1.0 + cosw0) / 2.0;
  const a0 = 1.0 + alpha;
  const a1 = -2.0 * cosw0;
  const a2 = 1.0 - alpha;

  let x1 = 0.0, x2 = 0.0, y1 = 0.0, y2 = 0.0;

  for (let i = 0; i < input.length; i++) {
    const x0 = input[i];
    const y0 = (b0 / a0) * x0 + (b1 / a0) * x1 + (b2 / a0) * x2 - (a1 / a0) * y1 - (a2 / a0) * y2;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
    output[i] = y0;
  }
  return output;
}

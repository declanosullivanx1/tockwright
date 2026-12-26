/**
 * Automated Acoustic Metric Verification Fixture
 * UUIDv7: 019b5bfb-7d80-7000-8000-000000000020
 * SemVer: 10.0.0
 * Timestamp: 2026-12-26T12:10:00Z
 */

export function calculateCrestFactor(samples) {
  let peak = 0.0;
  let sumSquares = 0.0;
  const len = samples.length;

  for (let i = 0; i < len; i++) {
    const abs = Math.abs(samples[i]);
    if (abs > peak) peak = abs;
    sumSquares += abs * abs;
  }

  const rms = Math.sqrt(sumSquares / Math.max(1, len));
  return {
    peak,
    rms,
    crestFactorDb: rms > 1e-9 ? 20.0 * Math.log10(peak / rms) : 0.0
  };
}

export function analyzeSpectralBands(samples, sampleRate) {
  const N = Math.min(2048, samples.length);
  let mudEnergy = 0.0;
  let clarityEnergy = 0.0;

  const mudFreqs = [60, 120, 180, 240];
  const clarityFreqs = [880, 1500, 2100, 3200, 4200];

  for (const f of mudFreqs) {
    const k = (2.0 * Math.PI * f) / sampleRate;
    let real = 0.0, imag = 0.0;
    for (let n = 0; n < N; n++) {
      const val = samples[n] * 0.5 * (1.0 - Math.cos((2.0 * Math.PI * n) / N));
      real += val * Math.cos(k * n);
      imag -= val * Math.sin(k * n);
    }
    mudEnergy += (real * real + imag * imag);
  }

  for (const f of clarityFreqs) {
    const k = (2.0 * Math.PI * f) / sampleRate;
    let real = 0.0, imag = 0.0;
    for (let n = 0; n < N; n++) {
      const val = samples[n] * 0.5 * (1.0 - Math.cos((2.0 * Math.PI * n) / N));
      real += val * Math.cos(k * n);
      imag -= val * Math.sin(k * n);
    }
    clarityEnergy += (real * real + imag * imag);
  }

  const mudDb = 10.0 * Math.log10(mudEnergy / N + 1e-12);
  const clarityDb = 10.0 * Math.log10(clarityEnergy / N + 1e-12);

  return { mudEnergyDb: mudDb, clarityEnergyDb: clarityDb, ratioDb: clarityDb - mudDb };
}

export function simulateWoodblockSynthesis(sampleRate = 48000, durationSec = 0.5) {
  const total = Math.floor(sampleRate * durationSec);
  const buf = new Float32Array(total);
  const f0 = 880.0;
  const modes = [
    { freq: f0, Q: 22.0, amp: 1.0, decay: 0.065 },
    { freq: f0 * 2.38, Q: 28.0, amp: 0.60, decay: 0.032 },
    { freq: f0 * 5.90, Q: 10.0, amp: 0.35, decay: 0.008 }
  ];

  const filters = modes.map((m) => {
    const w0 = (2.0 * Math.PI * m.freq) / sampleRate;
    const alpha = Math.sin(w0) / (2.0 * m.Q);
    const a0 = 1.0 + alpha;
    return {
      b0: alpha / a0, b1: 0.0, b2: -alpha / a0,
      a1: (-2.0 * Math.cos(w0)) / a0, a2: (1.0 - alpha) / a0,
      x1: 0, x2: 0, y1: 0, y2: 0, amp: m.amp, decay: m.decay
    };
  });

  for (let n = 0; n < total; n++) {
    const t = n / sampleRate;
    let impulse = 0.0;
    if (n < 18) impulse = (Math.random() * 2.0 - 1.0) * Math.cos((n / 18) * (Math.PI / 2.0));

    let outSample = 0.0;
    for (const flt of filters) {
      const env = Math.exp(-t / flt.decay);
      if (env > 0.0001) {
        const x0 = impulse * flt.amp;
        const y0 = (flt.b0 * x0) + (flt.b1 * flt.x1) + (flt.b2 * flt.x2) - (flt.a1 * flt.y1) - (flt.a2 * flt.y2);
        flt.x2 = flt.x1; flt.x1 = x0; flt.y2 = flt.y1; flt.y1 = y0;
        outSample += y0 * env;
      }
    }

    if (outSample > 0.95) outSample = 0.95 + 0.05 * Math.tanh((outSample - 0.95) / 0.05);
    else if (outSample < -0.95) outSample = -0.95 + 0.05 * Math.tanh((outSample + 0.95) / 0.05);

    buf[n] = outSample;
  }

  return buf;
}

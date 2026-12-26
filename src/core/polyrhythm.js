/**
 * Rational Fraction Multi-Phase Polyrhythm Engine
 * UUIDv7: 019b5bfb-7d80-7000-8000-000000000010
 * SemVer: 10.0.0
 * Timestamp: 2026-12-26T12:10:00Z
 */

export function gcdBigInt(a, b) {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

export function lcmBigInt(a, b) {
  if (a === 0n || b === 0n) return 0n;
  const product = a * b;
  const posProduct = product < 0n ? -product : product;
  return posProduct / gcdBigInt(a, b);
}

export class PolyrhythmEngine {
  constructor(ratioA, ratioB, bpm = 120.0) {
    this.ratioA = Math.min(32, Math.max(1, Math.trunc(ratioA)));
    this.ratioB = Math.min(32, Math.max(1, Math.trunc(ratioB)));
    this.bpm = Math.min(999.0, Math.max(1.0, bpm));

    this.bigRatioA = BigInt(this.ratioA);
    this.bigRatioB = BigInt(this.ratioB);
    this.lcmUnits = lcmBigInt(this.bigRatioA, this.bigRatioB);

    this.streamA = { pitchHz: 880.0, gainLinear: 0.8, enabled: true };
    this.streamB = { pitchHz: 1320.0, gainLinear: 0.65, enabled: true };
  }

  getBarDurationSec() {
    return (60.0 / this.bpm) * this.ratioA;
  }

  generateBarEvents(barStartTimeSec) {
    const events = [];
    const barDuration = this.getBarDurationSec();

    if (this.streamA.enabled) {
      for (let i = 0; i < this.ratioA; i++) {
        events.push({
          stream: 'A',
          timestamp: barStartTimeSec + (i / this.ratioA) * barDuration,
          frequency: i === 0 ? this.streamA.pitchHz * 1.36 : this.streamA.pitchHz,
          gain: i === 0 ? this.streamA.gainLinear : this.streamA.gainLinear * 0.7,
          accentLevel: i === 0 ? 3 : 1
        });
      }
    }

    if (this.streamB.enabled) {
      for (let j = 0; j < this.ratioB; j++) {
        const time = barStartTimeSec + (j / this.ratioB) * barDuration;
        const match = events.find((e) => Math.abs(e.timestamp - time) < 0.0001);
        if (match) {
          match.stream = 'COINCIDENCE';
          match.accentLevel = 3;
          match.gain = Math.min(1.0, match.gain + 0.15);
        } else {
          events.push({
            stream: 'B',
            timestamp: time,
            frequency: j === 0 ? this.streamB.pitchHz * 1.25 : this.streamB.pitchHz,
            gain: j === 0 ? this.streamB.gainLinear : this.streamB.gainLinear * 0.7,
            accentLevel: j === 0 ? 2 : 1
          });
        }
      }
    }

    return events.sort((a, b) => a.timestamp - b.timestamp);
  }

  isCoincidence(stepA, stepB) {
    return (BigInt(stepA) * this.bigRatioB) === (BigInt(stepB) * this.bigRatioA);
  }
}

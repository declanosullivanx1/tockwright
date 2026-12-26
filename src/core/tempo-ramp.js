/**
 * Continuous Parametric Accelerando / Ritardando Solver
 * UUIDv7: 019b5bfb-7d80-7000-8000-000000000012
 * SemVer: 10.0.0
 * Timestamp: 2026-12-26T12:10:00Z
 */

export class TempoRampScheduler {
  constructor(startBpm, targetBpm, durationSec) {
    this.startBpm = Math.min(999.0, Math.max(1.0, startBpm));
    this.targetBpm = Math.min(999.0, Math.max(1.0, targetBpm));
    this.durationSec = Math.max(0.1, durationSec);

    const rawRate = (this.targetBpm - this.startBpm) / this.durationSec;
    this.rateBpmPerSec = Math.min(120.0, Math.max(-120.0, rawRate));

    const d = this.durationSec;
    this.totalBeats = (this.startBpm * d + 0.5 * this.rateBpmPerSec * d * d) / 60.0;
  }

  getBeatTime(k) {
    if (k <= 0) return 0.0;
    const b0 = this.startBpm;
    const r = this.rateBpmPerSec;

    if (Math.abs(r) < 1e-6) return (60.0 * k) / b0;

    const discriminant = b0 * b0 + 120.0 * r * k;
    if (discriminant < 0) return this.durationSec;

    return Math.min(this.durationSec, Math.max(0.0, (-b0 + Math.sqrt(discriminant)) / r));
  }

  getInstantaneousBpm(tSec) {
    const clampedT = Math.min(this.durationSec, Math.max(0.0, tSec));
    return Math.min(999.0, Math.max(1.0, this.startBpm + this.rateBpmPerSec * clampedT));
  }
}

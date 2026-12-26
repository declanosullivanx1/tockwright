/**
 * Zero-Allocation Diagnostic Ring Buffer
 * UUIDv7: 019b5bfb-7d80-7000-8000-000000000018
 * SemVer: 10.0.0
 * Timestamp: 2026-12-26T12:10:00Z
 */

const RING_SIZE = 128;
const MASK = RING_SIZE - 1;

export class TelemetryEngine {
  constructor() {
    this.deltas = new Float32Array(RING_SIZE);
    this.timestamps = new Float64Array(RING_SIZE);
    this.underruns = new Uint32Array(1);
    this.cursor = 0;
    this.totalRecorded = 0;
    this.lastTimestamp = 0.0;
    this.onJitterWarning = null;
  }

  recordPulse(scheduledTimeSec, targetIntervalSec) {
    if (this.lastTimestamp > 0.0) {
      const deltaSec = scheduledTimeSec - this.lastTimestamp;
      const jitterMs = Math.abs(deltaSec - targetIntervalSec) * 1000.0;
      const idx = this.cursor & MASK;
      this.deltas[idx] = jitterMs;
      this.timestamps[idx] = scheduledTimeSec;
      this.cursor = (this.cursor + 1) & MASK;
      this.totalRecorded++;

      if (jitterMs > 2.0 && this.onJitterWarning) {
        this.onJitterWarning({ type: 'HIGH_JITTER', jitterMs });
      }
    }
    this.lastTimestamp = scheduledTimeSec;
  }

  recordUnderrun() {
    this.underruns[0]++;
  }

  reset() {
    this.deltas.fill(0.0);
    this.timestamps.fill(0.0);
    this.underruns[0] = 0;
    this.cursor = 0;
    this.totalRecorded = 0;
    this.lastTimestamp = 0.0;
  }

  getStats() {
    const count = Math.min(this.totalRecorded, RING_SIZE);
    if (count === 0) {
      return { count: 0, meanJitterMs: 0.0, stdDevJitterMs: 0.0, maxJitterMs: 0.0, underruns: this.underruns[0] };
    }

    let sum = 0.0;
    let max = 0.0;
    for (let i = 0; i < count; i++) {
      const val = this.deltas[i];
      sum += val;
      if (val > max) max = val;
    }

    const mean = sum / count;
    let sumVar = 0.0;
    for (let i = 0; i < count; i++) {
      const diff = this.deltas[i] - mean;
      sumVar += diff * diff;
    }

    return {
      count,
      meanJitterMs: Math.round(mean * 1000) / 1000,
      stdDevJitterMs: Math.round(Math.sqrt(sumVar / count) * 1000) / 1000,
      maxJitterMs: Math.round(max * 1000) / 1000,
      underruns: this.underruns[0]
    };
  }

  exportDiagnosticsJson() {
    return JSON.stringify({
      schemaVersion: '10.0.0',
      uuidv7: '019b5bfb-7d80-7000-8000-000000000018',
      timestampUtc: new Date().toISOString(),
      stats: this.getStats(),
      recentDeltasMs: Array.from(this.deltas.slice(0, Math.min(this.totalRecorded, RING_SIZE)))
    }, null, 2);
  }
}

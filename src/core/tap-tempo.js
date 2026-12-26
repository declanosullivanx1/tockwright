/**
 * Robust Tap-Tempo Analyzer with IQR Outlier Rejection
 * UUIDv7: 019b5bfb-7d80-7000-8000-000000000013
 * SemVer: 10.0.0
 * Timestamp: 2026-12-26T12:10:00Z
 */

const MAX_HISTORY = 16;
const RESET_TIMEOUT_MS = 2500.0;
const DEBOUNCE_MIN_INTERVAL_MS = 150.0;

export class TapTempoAnalyzer {
  constructor() {
    this.tapTimestamps = [];
    this.lastTapTime = 0.0;
  }

  registerTap(nowMs = performance.now()) {
    if (this.lastTapTime > 0.0 && (nowMs - this.lastTapTime) > RESET_TIMEOUT_MS) {
      this.reset();
    }

    if (this.lastTapTime > 0.0 && (nowMs - this.lastTapTime) < DEBOUNCE_MIN_INTERVAL_MS) {
      return { bpm: this.calculateBpm(), tapCount: this.tapTimestamps.length, confidence: 0.0 };
    }

    this.tapTimestamps.push(nowMs);
    if (this.tapTimestamps.length > MAX_HISTORY) this.tapTimestamps.shift();
    this.lastTapTime = nowMs;

    return {
      bpm: this.calculateBpm(),
      tapCount: this.tapTimestamps.length,
      confidence: this.calculateConfidence()
    };
  }

  reset() {
    this.tapTimestamps.length = 0;
    this.lastTapTime = 0.0;
  }

  calculateBpm() {
    const len = this.tapTimestamps.length;
    if (len < 2) return null;

    const intervals = [];
    for (let i = 1; i < len; i++) {
      intervals.push(this.tapTimestamps[i] - this.tapTimestamps[i - 1]);
    }

    if (intervals.length === 1) {
      return Math.min(300.0, Math.max(20.0, Math.round(60000.0 / intervals[0])));
    }

    let filtered = intervals;
    if (intervals.length >= 4) {
      const sorted = [...intervals].sort((a, b) => a - b);
      const q1 = sorted[Math.floor(sorted.length * 0.25)];
      const q3 = sorted[Math.floor(sorted.length * 0.75)];
      const iqr = q3 - q1;
      filtered = intervals.filter((v) => v >= q1 - 1.5 * iqr && v <= q3 + 1.5 * iqr);
      if (filtered.length === 0) filtered = intervals;
    }

    let weightSum = 0.0;
    let weightedIntervalSum = 0.0;
    const n = filtered.length;

    for (let i = 0; i < n; i++) {
      const weight = Math.pow(0.85, n - 1 - i);
      weightedIntervalSum += filtered[i] * weight;
      weightSum += weight;
    }

    return Math.min(300.0, Math.max(20.0, Math.round((60000.0 / (weightedIntervalSum / weightSum)) * 10) / 10));
  }

  calculateConfidence() {
    const len = this.tapTimestamps.length;
    if (len < 3) return 0.25 * len;
    const intervals = [];
    for (let i = 1; i < len; i++) intervals.push(this.tapTimestamps[i] - this.tapTimestamps[i - 1]);
    const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    let sumVar = 0.0;
    for (const v of intervals) sumVar += (v - mean) * (v - mean);
    return Math.max(0.0, Math.min(1.0, 1.0 - (Math.sqrt(sumVar / intervals.length) / (mean || 1.0)) * 2.0));
  }
}

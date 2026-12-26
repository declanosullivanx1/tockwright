/**
 * Dual-Timer Web Audio Lookahead Engine
 * UUIDv7: 019b5bfb-7d80-7000-8000-000000000009
 * SemVer: 10.0.0
 * Timestamp: 2026-12-26T12:10:00Z
 */

import { sanitizeParams } from './contracts.js';

export class LookaheadScheduler {
  constructor(audioCtx, workletNode = null, initialConfig = {}) {
    this.audioCtx = audioCtx;
    this.workletNode = workletNode;
    this.config = sanitizeParams(initialConfig, audioCtx ? audioCtx.sampleRate : 48000);

    this.isRunning = false;
    this.nextPulseTime = 0.0;
    this.currentTick = 0;
    this.worker = null;
    this.fallbackTimerId = null;
    this.onVisualTick = null;

    this.initWorker();
  }

  initWorker() {
    try {
      this.worker = new Worker('/src/workers/timer-worker.js', { type: 'module' });
      this.worker.onmessage = () => this.onScheduleTick();
    } catch {
      this.worker = null;
    }
  }

  updateConfig(newParams) {
    this.config = sanitizeParams(
      { ...this.config, ...newParams },
      this.audioCtx ? this.audioCtx.sampleRate : 48000
    );
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.currentTick = 0;

    const lookaheadSec = this.config.lookaheadMs / 1000.0;
    this.nextPulseTime = this.audioCtx.currentTime + lookaheadSec;

    if (this.worker) {
      this.worker.postMessage({ action: 'START', intervalMs: this.config.lookaheadMs });
    } else {
      this.fallbackTimerId = setInterval(() => this.onScheduleTick(), this.config.lookaheadMs);
    }
  }

  stop() {
    this.isRunning = false;
    if (this.worker) this.worker.postMessage({ action: 'STOP' });
    if (this.fallbackTimerId !== null) {
      clearInterval(this.fallbackTimerId);
      this.fallbackTimerId = null;
    }
    if (this.workletNode) {
      this.workletNode.port.postMessage({ type: 'FLUSH' });
    }
  }

  onScheduleTick() {
    if (!this.isRunning || !this.audioCtx) return;

    const now = this.audioCtx.currentTime;
    const windowEnd = now + (this.config.maxScheduleLookaheadMs / 1000.0);

    if (this.nextPulseTime < now - 0.100) {
      this.nextPulseTime = now + (this.config.lookaheadMs / 1000.0);
    }

    while (this.nextPulseTime < windowEnd) {
      this.dispatchPulse(this.nextPulseTime, this.currentTick);

      const secondsPerBeat = 60.0 / this.config.bpm;
      const secondsPerTick = secondsPerBeat / this.config.subdivision;

      let tickDelta = secondsPerTick;
      if (this.config.subdivision > 1 && this.config.swingPct !== 50.0) {
        const isOddSub = (this.currentTick % this.config.subdivision) % 2 === 1;
        const swingFactor = (this.config.swingPct - 50.0) / 50.0;
        tickDelta += (isOddSub ? -1 : 1) * (secondsPerTick * swingFactor * 0.33);
      }

      this.nextPulseTime += tickDelta;
      this.currentTick++;
    }
  }

  dispatchPulse(time, tick) {
    const ticksPerBar = this.config.beatsPerBar * this.config.subdivision;
    const barIndex = tick % ticksPerBar;
    const isDownbeat = barIndex === 0;
    const isBeat = barIndex % this.config.subdivision === 0;

    let accent = 1;
    let gainMultiplier = 0.5;
    let pitchMultiplier = 1.0;

    if (isDownbeat) {
      accent = 3;
      gainMultiplier = 1.0;
      pitchMultiplier = 1.363;
    } else if (isBeat) {
      accent = 2;
      gainMultiplier = 0.75;
      pitchMultiplier = 1.08;
    } else {
      accent = 0;
      gainMultiplier = 0.35;
      pitchMultiplier = 0.852;
    }

    if (this.workletNode) {
      this.workletNode.port.postMessage({
        type: 'PULSE',
        payload: {
          timestamp: time,
          frequency: this.config.pitchHz * pitchMultiplier,
          gain: this.config.gainLinear * gainMultiplier,
          attackMs: this.config.attackMs,
          decayMs: this.config.decayMs,
          accentLevel: accent
        }
      });
    }

    if (this.onVisualTick) {
      const delayMs = Math.max(0, (time - this.audioCtx.currentTime) * 1000.0);
      setTimeout(() => {
        if (this.isRunning && this.onVisualTick) {
          this.onVisualTick({ tick, isDownbeat, isBeat, time });
        }
      }, delayMs);
    }
  }
}

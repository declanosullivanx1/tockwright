/**
 * Strict Parameter Validation & Audio Invariants Contract Engine
 * UUIDv7: 019b5bfb-7d80-7000-8000-000000000008
 * SemVer: 10.0.0
 * Timestamp: 2026-12-26T12:10:00Z
 */

export const BOUNDS = Object.freeze({
  BPM_MIN: 1.0,
  BPM_MAX: 999.0,
  BPM_PRACTICE_MIN: 20.0,
  BPM_PRACTICE_MAX: 300.0,
  BEATS_PER_BAR_MIN: 1,
  BEATS_PER_BAR_MAX: 64,
  SUBDIVISION_MIN: 1,
  SUBDIVISION_MAX: 32,
  PITCH_HZ_MIN: 20.0,
  GAIN_LINEAR_MIN: 0.0,
  GAIN_LINEAR_MAX: 1.0,
  ATTACK_MS_MIN: 0.1,
  ATTACK_MS_MAX: 500.0,
  DECAY_MS_MIN: 1.0,
  DECAY_MS_MAX: 5000.0,
  SWING_PCT_MIN: 0.0,
  SWING_PCT_MAX: 75.0,
  RAMP_RATE_BPM_PER_SEC_MIN: 0.0,
  RAMP_RATE_BPM_PER_SEC_MAX: 120.0,
  LOOKAHEAD_MS_MIN: 25.0,
  LOOKAHEAD_MS_MAX: 500.0,
  JITTER_TOLERANCE_MS_MIN: 0.1,
  JITTER_TOLERANCE_MS_MAX: 25.0
});

export const DEFAULT_CONFIG = Object.freeze({
  bpm: 120.0,
  beatsPerBar: 4,
  subdivision: 1,
  pitchHz: 880.0,
  gainLinear: 0.75,
  attackMs: 0.8,
  decayMs: 65.0,
  swingPct: 50.0,
  rampRateBpmPerSec: 0.0,
  lookaheadMs: 25.0,
  maxScheduleLookaheadMs: 100.0,
  jitterToleranceMs: 2.0
});

export function clampNumeric(value, min, max, fallback, decimalPlaces = 4) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const clamped = Math.min(max, Math.max(min, value));
  const factor = 10 ** decimalPlaces;
  return Math.round(clamped * factor) / factor;
}

export function clampInteger(value, min, max, fallback) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

export function sanitizeParams(input = {}, sampleRate = 48000) {
  const safeSr = (typeof sampleRate === 'number' && Number.isFinite(sampleRate) && sampleRate > 0) ? sampleRate : 48000;
  const nyquist = Math.round((safeSr * 0.45) * 10000) / 10000;

  return Object.freeze({
    bpm: clampNumeric(input.bpm, BOUNDS.BPM_MIN, BOUNDS.BPM_MAX, DEFAULT_CONFIG.bpm, 2),
    beatsPerBar: clampInteger(input.beatsPerBar, BOUNDS.BEATS_PER_BAR_MIN, BOUNDS.BEATS_PER_BAR_MAX, DEFAULT_CONFIG.beatsPerBar),
    subdivision: clampInteger(input.subdivision, BOUNDS.SUBDIVISION_MIN, BOUNDS.SUBDIVISION_MAX, DEFAULT_CONFIG.subdivision),
    pitchHz: clampNumeric(input.pitchHz, BOUNDS.PITCH_HZ_MIN, nyquist, DEFAULT_CONFIG.pitchHz, 2),
    gainLinear: clampNumeric(input.gainLinear, BOUNDS.GAIN_LINEAR_MIN, BOUNDS.GAIN_LINEAR_MAX, DEFAULT_CONFIG.gainLinear, 4),
    attackMs: clampNumeric(input.attackMs, BOUNDS.ATTACK_MS_MIN, BOUNDS.ATTACK_MS_MAX, DEFAULT_CONFIG.attackMs, 2),
    decayMs: clampNumeric(input.decayMs, BOUNDS.DECAY_MS_MIN, BOUNDS.DECAY_MS_MAX, DEFAULT_CONFIG.decayMs, 2),
    swingPct: clampNumeric(input.swingPct, BOUNDS.SWING_PCT_MIN, BOUNDS.SWING_PCT_MAX, DEFAULT_CONFIG.swingPct, 2),
    rampRateBpmPerSec: clampNumeric(input.rampRateBpmPerSec, BOUNDS.RAMP_RATE_BPM_PER_SEC_MIN, BOUNDS.RAMP_RATE_BPM_PER_SEC_MAX, DEFAULT_CONFIG.rampRateBpmPerSec, 2),
    lookaheadMs: clampNumeric(input.lookaheadMs, BOUNDS.LOOKAHEAD_MS_MIN, BOUNDS.LOOKAHEAD_MS_MAX, DEFAULT_CONFIG.lookaheadMs, 2),
    maxScheduleLookaheadMs: clampNumeric(input.maxScheduleLookaheadMs, 25.0, 500.0, DEFAULT_CONFIG.maxScheduleLookaheadMs, 2),
    jitterToleranceMs: clampNumeric(input.jitterToleranceMs, BOUNDS.JITTER_TOLERANCE_MS_MIN, BOUNDS.JITTER_TOLERANCE_MS_MAX, DEFAULT_CONFIG.jitterToleranceMs, 2)
  });
}

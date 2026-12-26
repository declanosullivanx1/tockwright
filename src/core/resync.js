/**
 * WebKit AudioContext Interruption, Visibility & Sample-Rate Resync Engine
 * UUIDv7: 019b5bfb-7d80-7000-8000-000000000014
 * SemVer: 10.0.0
 * Timestamp: 2026-12-26T12:10:00Z
 */

export const RESYNC_STATE = Object.freeze({
  IDLE: 'IDLE',
  RUNNING: 'RUNNING',
  SUSPENDED: 'SUSPENDED',
  INTERRUPTED: 'INTERRUPTED',
  RECOVERING: 'RECOVERING'
});

export class ResyncEngine {
  constructor(audioCtx, callbacks = {}) {
    this.audioCtx = audioCtx;
    this.callbacks = callbacks;
    this.state = RESYNC_STATE.IDLE;
    this.lastKnownSampleRate = audioCtx ? audioCtx.sampleRate : 48000;
    this.dummyAudioElement = null;

    this.boundVisibilityHandler = () => this.handleVisibilityChange();
    this.boundStateChangeHandler = () => this.handleContextStateChange();

    this.initAudioCategoryLock();
  }

  attach() {
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', this.boundVisibilityHandler);
    }
    if (this.audioCtx) {
      this.audioCtx.onstatechange = this.boundStateChangeHandler;
      this.lastKnownSampleRate = this.audioCtx.sampleRate;
    }
    this.state = (this.audioCtx && this.audioCtx.state === 'running')
      ? RESYNC_STATE.RUNNING
      : RESYNC_STATE.IDLE;
  }

  detach() {
    if (typeof document !== 'undefined' && document.removeEventListener) {
      document.removeEventListener('visibilitychange', this.boundVisibilityHandler);
    }
    if (this.audioCtx) this.audioCtx.onstatechange = null;
    if (this.dummyAudioElement) {
      this.dummyAudioElement.pause();
      this.dummyAudioElement.src = '';
      this.dummyAudioElement = null;
    }
    this.state = RESYNC_STATE.IDLE;
  }

  initAudioCategoryLock() {
    if (typeof document === 'undefined') return;
    try {
      const silentWavBase64 = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
      this.dummyAudioElement = new Audio(silentWavBase64);
      this.dummyAudioElement.loop = true;
      this.dummyAudioElement.volume = 0.001;
    } catch {
      this.dummyAudioElement = null;
    }
  }

  async engagePlaybackLock() {
    if (this.dummyAudioElement) {
      try {
        await this.dummyAudioElement.play();
      } catch {}
    }
  }

  async handleVisibilityChange() {
    if (typeof document === 'undefined') return;
    if (document.hidden) {
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.state = RESYNC_STATE.INTERRUPTED;
      }
    } else {
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        await this.attemptRecovery();
      }
    }
  }

  async handleContextStateChange() {
    if (!this.audioCtx) return;
    const ctxState = this.audioCtx.state;
    if (ctxState === 'suspended' || ctxState === 'interrupted') {
      this.state = RESYNC_STATE.INTERRUPTED;
      if (this.callbacks.onPauseRequested) this.callbacks.onPauseRequested();
    } else if (ctxState === 'running') {
      this.checkSampleRateMutation();
      this.state = RESYNC_STATE.RUNNING;
    }
  }

  checkSampleRateMutation() {
    if (!this.audioCtx) return;
    const cur = this.audioCtx.sampleRate;
    if (cur !== this.lastKnownSampleRate && cur > 0) {
      this.lastKnownSampleRate = cur;
      if (this.callbacks.onSampleRateChanged) this.callbacks.onSampleRateChanged(cur);
    }
  }

  async attemptRecovery() {
    if (!this.audioCtx) return false;
    this.state = RESYNC_STATE.RECOVERING;
    try {
      await this.audioCtx.resume();
      this.checkSampleRateMutation();
      this.state = RESYNC_STATE.RUNNING;
      if (this.callbacks.onResumeRequested) this.callbacks.onResumeRequested();
      return true;
    } catch {
      this.state = RESYNC_STATE.INTERRUPTED;
      return false;
    }
  }
}

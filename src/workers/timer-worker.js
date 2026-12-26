/**
 * Dedicated High-Precision Worker Timer
 * UUIDv7: 019b5bfb-7d80-7000-8000-000000000019
 * SemVer: 10.0.0
 * Timestamp: 2026-12-26T12:10:00Z
 */

let timerId = null;
let intervalMs = 25;

self.onmessage = (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== 'object') return;

  switch (msg.action) {
    case 'START':
      if (typeof msg.intervalMs === 'number' && msg.intervalMs > 0) {
        intervalMs = msg.intervalMs;
      }
      if (timerId !== null) clearInterval(timerId);
      timerId = setInterval(() => {
        self.postMessage({ type: 'TICK', timestampMs: performance.now() });
      }, intervalMs);
      break;

    case 'STOP':
      if (timerId !== null) {
        clearInterval(timerId);
        timerId = null;
      }
      break;
  }
};

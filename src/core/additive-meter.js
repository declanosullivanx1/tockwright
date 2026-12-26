/**
 * Additive Metric Pattern & Asymmetric Pulse Compiler
 * UUIDv7: 019b5bfb-7d80-7000-8000-000000000011
 * SemVer: 10.0.0
 * Timestamp: 2026-12-26T12:10:00Z
 */

export function parseAdditiveMeter(expression) {
  const fallback = Object.freeze({
    expression: '4/4',
    groups: [4],
    totalBeats: 4,
    denominator: 4,
    pulses: [
      { pulseIndex: 0, accentLevel: 3, isBarStart: true, isGroupStart: true, groupIndex: 0 },
      { pulseIndex: 1, accentLevel: 1, isBarStart: false, isGroupStart: false, groupIndex: 0 },
      { pulseIndex: 2, accentLevel: 2, isBarStart: false, isGroupStart: false, groupIndex: 0 },
      { pulseIndex: 3, accentLevel: 1, isBarStart: false, isGroupStart: false, groupIndex: 0 }
    ]
  });

  if (typeof expression !== 'string' || !expression.trim()) return fallback;

  const clean = expression.replace(/\s+/g, '');
  const slashIdx = clean.indexOf('/');
  if (slashIdx === -1) return fallback;

  const numPart = clean.slice(0, slashIdx);
  const den = parseInt(clean.slice(slashIdx + 1), 10);

  if (!Number.isInteger(den) || den <= 0 || (den & (den - 1)) !== 0) return fallback;

  const groupTokens = numPart.split('+');
  const groups = [];
  let total = 0;

  for (const token of groupTokens) {
    const val = parseInt(token, 10);
    if (!Number.isInteger(val) || val <= 0) return fallback;
    groups.push(val);
    total += val;
  }

  if (total > 64 || groups.length === 0) return fallback;

  const pulses = [];
  let pulseCounter = 0;

  for (let g = 0; g < groups.length; g++) {
    for (let p = 0; p < groups[g]; p++) {
      pulses.push({
        pulseIndex: pulseCounter,
        accentLevel: pulseCounter === 0 ? 3 : (p === 0 ? 2 : 1),
        isBarStart: pulseCounter === 0,
        isGroupStart: p === 0,
        groupIndex: g
      });
      pulseCounter++;
    }
  }

  return Object.freeze({
    expression: clean,
    groups: Object.freeze(groups),
    totalBeats: total,
    denominator: den,
    pulses: Object.freeze(pulses)
  });
}

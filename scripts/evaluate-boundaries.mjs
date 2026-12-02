import { charge, plan, samplePoster } from '../lib/offer-engine.ts';

// Authored fault families, not a random sample of merchant campaigns.
const cases = [
  ['inclusive_to_exclusive', {}, { inclusive: false }, true],
  ['exclusive_to_inclusive', { inclusive: false }, {}, true],
  ['minimum_raised', {}, { minimum: 100000 }, true],
  ['minimum_lowered', {}, { minimum: 99800 }, true],
  ['discount_reduced', {}, { discount: 15000 }, true],
  ['discount_increased', {}, { discount: 25000 }, true],
  ['inclusive_match', {}, {}, false],
  ['exclusive_match', { inclusive: false }, { inclusive: false }, false],
];
const rows = cases.map(([id, posterPatch, settingsPatch, expectedMismatch]) => {
  const poster = { ...samplePoster, ...posterPatch };
  const settings = { ...samplePoster, ...settingsPatch };
  // Baseline: one eligible UPI cart INR 100 above both thresholds.
  const purchase = { amount: Math.max(poster.minimum, settings.minimum) + 10000, method: 'upi' };
  const boundary = plan(poster, settings);
  return {
    id, poster, settings, expectedMismatch,
    baselineCartPaise: purchase.amount,
    baselineDetected: charge(poster, purchase) !== charge(settings, purchase),
    boundaryDetected: boundary.some((c) => c.difference !== 0),
    baselineChecks: 1, boundaryChecks: boundary.length,
  };
});
const summarize = (key) => ({
  detected: rows.filter((r) => r.expectedMismatch && r[key]).length,
  missed: rows.filter((r) => r.expectedMismatch && !r[key]).map((r) => r.id),
  falseAlarms: rows.filter((r) => !r.expectedMismatch && r[key]).length,
});
console.log(JSON.stringify({
  dataset: 'authored-boundary-faults-v1',
  mode: 'deterministic_simulation',
  limitations: 'Eight authored rule pairs. No AI, payments, merchant sample, saved revenue or review-time measurement. The baseline is intentionally a single happy-path cart. Boundary checks use more purchases.',
  mismatches: rows.filter((r) => r.expectedMismatch).length,
  matchingControls: rows.filter((r) => !r.expectedMismatch).length,
  baseline: summarize('baselineDetected'), boundary: summarize('boundaryDetected'),
  checks: { baseline: rows.length, boundary: rows.reduce((sum, r) => sum + r.boundaryChecks, 0) },
  rows,
}, null, 2));
if (rows.some((r) => r.boundaryDetected !== r.expectedMismatch)) process.exitCode = 1;

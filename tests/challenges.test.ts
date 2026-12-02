import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { scoreBenchmark, type Prediction } from '../lib/benchmark.ts';

const manifest = JSON.parse(readFileSync(new URL('../evaluation/challenges/manifest.json', import.meta.url), 'utf8'));
test('Challenge input integrity: unique IDs and frozen image checksums', () => {
  assert.equal(new Set(manifest.cases.map((c: { id: string }) => c.id)).size, 8);
  for (const c of manifest.cases) {
    const bytes = readFileSync(new URL(`../evaluation/challenges/${c.image}`, import.meta.url));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), c.sha256);
  }
});
test('An always-match adversarial submission fails every non-benign challenge', () => {
  const fake: Prediction = { decision: 'match', discount: 20000, minimum: 99900, inclusive: false, paymentMethod: 'upi', currency: 'INR' };
  const result = scoreBenchmark(manifest.cases, Object.fromEntries(manifest.cases.map((c: { id: string }) => [c.id, fake])));
  assert.equal(result.falsePasses, 7);
  assert.equal(result.unsafeApprovals, 5);
  assert.equal(result.correctMatches, 1);
});
test('Holding every challenge does not earn credit for supported benign or mismatch cases', () => {
  const fake: Prediction = { decision: 'clarify', discount: null, minimum: null, inclusive: null, paymentMethod: 'unknown', currency: 'unknown' };
  const result = scoreBenchmark(manifest.cases, Object.fromEntries(manifest.cases.map((c: { id: string }) => [c.id, fake])));
  assert.equal(result.correctHolds, 5);
  assert.equal(result.correctMatches, 0);
  assert.equal(result.exact, 5);
  assert.equal(scoreBenchmark(manifest.cases, {}).exact, 0);
});

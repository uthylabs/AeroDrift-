import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampIndex,
  computeBoxFit,
  computeRailOffset,
  computeShoeFit,
  createWheelState,
  processWheelSample,
  type ShoeSpec,
} from './selector-logic';

const VOLT: ShoeSpec = {
  id: '04',
  colourway: 'Volt',
  model: 'Volt Surge',
  isNew: false,
  sheet: false,
  bbox: [0.166, 0.0824, 0.832, 0.9294],
};

const EMBER: ShoeSpec = {
  id: '06',
  colourway: 'Ember',
  model: 'Aero Drift',
  isNew: false,
  sheet: true,
  bbox: [0.0297, 0.0591, 0.3162, 0.4392],
};

test('computeShoeFit preserves source aspect ratio and maps bbox to 0..100%', () => {
  const fit = computeShoeFit(EMBER);
  const bw = EMBER.bbox[2] - EMBER.bbox[0];
  const bh = EMBER.bbox[3] - EMBER.bbox[1];
  const expectedAr = (bw * 3504) / (bh * 2336);
  assert.ok(Math.abs(fit.ar - expectedAr) < 1e-6);
  assert.ok(Math.abs(fit.imgWidthPct - 100 / bw) < 1e-6);
  assert.ok(Math.abs(fit.imgLeftPct - (-EMBER.bbox[0] / bw) * 100) < 1e-6);

  const voltFit = computeShoeFit(VOLT);
  assert.ok(voltFit.ar > 1);
});

test('computeBoxFit aligns soles to bottom for all aspect ratios', () => {
  const wide = computeBoxFit(1.6, 1.3);
  assert.equal(wide.widthPct, 100);
  assert.ok(Math.abs(wide.topPct + wide.heightPct - 100) < 1e-6);

  const tall = computeBoxFit(1.1, 1.3);
  assert.equal(tall.heightPct, 100);
  assert.equal(tall.topPct, 0);
  assert.ok(Math.abs(tall.leftPct * 2 + tall.widthPct - 100) < 1e-6);
});

test('computeRailOffset clamps cleanly at start and end', () => {
  const atStart = computeRailOffset(0, 82, 22, 7, 12);
  assert.equal(atStart, 0);

  const atEnd = computeRailOffset(11, 82, 22, 7, 12);
  const expectedMax = (12 * 82 + 11 * 22) - (7 * 82 + 6 * 22);
  assert.equal(atEnd, expectedMax);

  const middle = computeRailOffset(5, 82, 22, 7, 12);
  assert.ok(middle > 0 && middle < expectedMax);
});

test('wheel gesture fires one step per flick and ignores inertia tail', () => {
  let s = createWheelState();
  const r1 = processWheelSample(s, 0, 80, 0, 900, 100);
  assert.equal(r1.stepDir, 1);
  s = r1.state;

  // Decaying inertia tail should not re-trigger
  for (const [t, dy] of [
    [116, 55],
    [132, 35],
    [148, 18],
    [164, 6],
  ]) {
    const r = processWheelSample(s, 0, dy, 0, 900, t);
    assert.equal(r.stepDir, null);
    s = r.state;
  }

  // New flick > 180ms later triggers a new step
  const r2 = processWheelSample(s, 0, -60, 0, 900, 400);
  assert.equal(r2.stepDir, -1);
});

test('wheel sustained scroll fires again after 1200ms', () => {
  let s = createWheelState();
  const r1 = processWheelSample(s, 0, 24, 0, 900, 0);
  assert.equal(r1.stepDir, 1);
  s = r1.state;

  const r2 = processWheelSample(s, 0, 24, 0, 900, 100);
  assert.equal(r2.stepDir, null);
  s = r2.state;

  const r3 = processWheelSample(s, 0, 24, 0, 900, 200);
  assert.equal(r3.stepDir, null);
  s = r3.state;

  // Sustained event at 1250ms (>= 1200ms)
  const r4 = processWheelSample(s, 0, 24, 0, 900, 1250);
  // Gap > 180ms resets history so it acts as a new impulse too; let's test continuous 100ms ticks up to 1200ms
  assert.equal(r4.stepDir, 1);

  let s2 = createWheelState();
  let steps = 0;
  for (let t = 0; t <= 1300; t += 100) {
    const res = processWheelSample(s2, 0, 20, 0, 900, t);
    if (res.stepDir !== null) steps++;
    s2 = res.state;
  }
  assert.equal(steps, 2);
});

test('clampIndex stays within 0..11', () => {
  assert.equal(clampIndex(-1), 0);
  assert.equal(clampIndex(12), 11);
  assert.equal(clampIndex(5), 5);
});

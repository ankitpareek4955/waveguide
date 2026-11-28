import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeWaveguide,
  executeModeSearch,
  formatAnalysisCsv,
  validateWaveguideInput,
} from './analyzer';
import { SPEED_OF_LIGHT, FREE_SPACE_IMPEDANCE } from './physics';

test('validates waveguide inputs and rejects invalid geometry or indices', () => {
  const invalidNeg = validateWaveguideInput({
    aMm: -5,
    bMm: 10.16,
    frequencyGhz: 10,
    mMax: 3,
    nMax: 3,
  });
  assert.equal(invalidNeg.valid, false);
  assert.ok(invalidNeg.errors.length >= 1);

  const invalidZeroIndices = validateWaveguideInput({
    aMm: 22.86,
    bMm: 10.16,
    frequencyGhz: 10,
    mMax: 0,
    nMax: 0,
  });
  assert.equal(invalidZeroIndices.valid, false);
});

test('WR-90 X-band at 10 GHz produces accurate TE10 dominant mode and exact counts', () => {
  const result = analyzeWaveguide({
    aMm: 22.86,
    bMm: 10.16,
    frequencyGhz: 10.0,
    mMax: 4,
    nMax: 4,
  });

  // For mMax=4, nMax=4:
  // TE count = (5 * 5) - 1 = 24 (excludes TE00)
  // TM count = 4 * 4 = 16 (m>=1, n>=1)
  // Total = 40
  assert.equal(result.teCount, 24);
  assert.equal(result.tmCount, 16);
  assert.equal(result.totalModes, 40);

  // Verify no duplicates and no invalid modes (TE00, TM10, TM01)
  const ids = new Set(result.sortedModes.map((m) => m.id));
  assert.equal(ids.size, 40);
  assert.equal(ids.has('TE00'), false);
  assert.equal(ids.has('TM10'), false);
  assert.equal(ids.has('TM01'), false);

  // Dominant mode is TE10 with fc = c / (2a) ≈ 6.55714 GHz
  assert.equal(result.dominantModes.length, 1);
  assert.equal(result.dominantModes[0].id, 'TE10');
  const expectedFc = SPEED_OF_LIGHT / (2 * 22.86e-3) / 1e9;
  assert.ok(Math.abs(result.dominantModes[0].cutoffFrequencyGhz - expectedFc) < 1e-6);

  // First 5 modes for WR-90 (a=22.86, b=10.16): TE10, TE20, TE01, TE11, TM11
  assert.deepEqual(
    result.firstFiveModes.map((m) => m.id),
    ['TE10', 'TE20', 'TE01', 'TE11', 'TM11']
  );

  // At 10 GHz, only TE10 propagates (fc = 6.557 GHz < 10 GHz; next is TE20 at 13.114 GHz)
  assert.equal(result.propagatingCount, 1);
  assert.equal(result.evanescentCount, 39);
  assert.equal(result.singleModeBandwidthGhz.isSingleModeOperating, true);

  // Verify TE10 propagation physics: vp * vg = c^2 and Z_TE > eta_0
  const te10 = result.dominantModes[0];
  assert.equal(te10.propagation.status, 'Propagating');
  assert.ok(te10.propagation.phaseVelocityMPerS !== null);
  assert.ok(te10.propagation.groupVelocityMPerS !== null);
  const vpVgProduct =
    te10.propagation.phaseVelocityMPerS! * te10.propagation.groupVelocityMPerS!;
  assert.ok(Math.abs(vpVgProduct - SPEED_OF_LIGHT ** 2) / SPEED_OF_LIGHT ** 2 < 1e-12);
  assert.ok(te10.propagation.teWaveImpedanceOhms! > FREE_SPACE_IMPEDANCE);
  assert.equal(te10.propagation.tmWaveImpedanceOhms, null);
});

test('multi-mode operation at 18 GHz identifies highest vp and lowest vg correctly', () => {
  const result = analyzeWaveguide({
    aMm: 22.86,
    bMm: 10.16,
    frequencyGhz: 18.0,
    mMax: 4,
    nMax: 4,
  });

  // Propagating modes below 18 GHz: TE10 (6.557), TE20 (13.114), TE01 (14.753), TE11 (16.145), TM11 (16.145)
  assert.equal(result.propagatingCount, 5);
  assert.deepEqual(
    result.propagatingModes.map((m) => m.id),
    ['TE10', 'TE20', 'TE01', 'TE11', 'TM11']
  );

  // Both TE11 and TM11 share the highest cutoff frequency < 18 GHz, so they tie for highest vp & lowest vg
  assert.deepEqual(
    result.extrema.highestPhaseVelocity.map((m) => m.id),
    ['TE11', 'TM11']
  );
  assert.deepEqual(
    result.extrema.lowestGroupVelocity.map((m) => m.id),
    ['TE11', 'TM11']
  );

  // Check TM11 impedance < eta_0 and TE11 impedance > eta_0
  const te11 = result.propagatingModes.find((m) => m.id === 'TE11')!;
  const tm11 = result.propagatingModes.find((m) => m.id === 'TM11')!;
  assert.ok(te11.propagation.teWaveImpedanceOhms! > FREE_SPACE_IMPEDANCE);
  assert.equal(te11.propagation.tmWaveImpedanceOhms, null);
  assert.ok(tm11.propagation.tmWaveImpedanceOhms! < FREE_SPACE_IMPEDANCE);
  assert.equal(tm11.propagation.teWaveImpedanceOhms, null);

  // Check Z_TE * Z_TM = eta_0^2 for degenerate pair at same frequency
  const zProduct =
    te11.propagation.teWaveImpedanceOhms! * tm11.propagation.tmWaveImpedanceOhms!;
  assert.ok(Math.abs(zProduct - FREE_SPACE_IMPEDANCE ** 2) < 1e-6);
});

test('Merge Sort maintains strict non-decreasing cutoff order and detects degeneracies', () => {
  const result = analyzeWaveguide({
    aMm: 20,
    bMm: 20,
    frequencyGhz: 12,
    mMax: 3,
    nMax: 3,
    degeneracyToleranceGhz: 0.05,
  });

  for (let i = 1; i < result.sortedModes.length; i += 1) {
    assert.ok(
      result.sortedModes[i].cutoffFrequencyGhz >=
        result.sortedModes[i - 1].cutoffFrequencyGhz - 1e-12
    );
  }

  // Square 20x20 waveguide has co-dominant TE10 and TE01 at exact same fc
  assert.deepEqual(
    result.dominantModes.map((m) => m.id),
    ['TE01', 'TE10']
  );
  assert.ok(result.degenerateGroups.some((g) => g.kind === 'exact'));
  assert.ok(result.sortMetrics.comparisons > 0);
  assert.equal(result.sortMetrics.algorithm, 'Merge Sort');
});

test('Search & Filter facility supports exact mode lookup, below-frequency, and cutoff range', () => {
  const baseInput = {
    aMm: 22.86,
    bMm: 10.16,
    frequencyGhz: 10.0,
    mMax: 4,
    nMax: 4,
  };

  const exactRes = executeModeSearch({
    input: baseInput,
    queryType: 'exact',
    modeQuery: 'tm 1,1',
  });
  assert.equal(exactRes.matches.length, 1);
  assert.equal(exactRes.matches[0].id, 'TM11');
  assert.equal(exactRes.trace.timeComplexity, 'O(1)');

  const belowRes = executeModeSearch({
    input: baseInput,
    queryType: 'below',
    frequencyLimitGhz: 15.0,
  });
  assert.deepEqual(
    belowRes.matches.map((m) => m.id),
    ['TE10', 'TE20', 'TE01']
  );

  const rangeRes = executeModeSearch({
    input: baseInput,
    queryType: 'range',
    minCutoffGhz: 13.0,
    maxCutoffGhz: 17.0,
  });
  assert.deepEqual(
    rangeRes.matches.map((m) => m.id),
    ['TE20', 'TE01', 'TE11', 'TM11']
  );

  // CSV export sanity check
  const csv = formatAnalysisCsv(analyzeWaveguide(baseInput));
  assert.ok(csv.includes('Rank,Mode,Type,m,n'));
  assert.ok(csv.includes('TE10,TE,1,0'));
});

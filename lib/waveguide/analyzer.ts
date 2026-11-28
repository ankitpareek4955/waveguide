import {
  findDegenerateModeGroups,
  mergeSortModes,
  searchModeExact,
  searchModesBelowFrequency,
  searchModesInCutoffRange,
} from './algorithms';
import {
  FREE_SPACE_IMPEDANCE,
  SPEED_OF_LIGHT,
  computeCutoffFrequencyGhz,
  computeCutoffWavelengthMm,
  computePropagationParameters,
} from './physics';
import type {
  PropagationExtrema,
  SearchRequestPayload,
  SearchResponsePayload,
  WaveguideAnalysisResult,
  WaveguideInput,
  WaveguideModeRecord,
} from './types';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  sanitized?: Required<WaveguideInput>;
}

/**
 * Validates waveguide geometry, frequency, and index limit inputs.
 */
export function validateWaveguideInput(input: WaveguideInput): ValidationResult {
  const errors: string[] = [];

  if (!Number.isFinite(input.aMm) || input.aMm <= 0 || input.aMm > 10000) {
    errors.push('Broad dimension a must be a positive number between 0 and 10,000 mm.');
  }
  if (!Number.isFinite(input.bMm) || input.bMm <= 0 || input.bMm > 10000) {
    errors.push('Narrow dimension b must be a positive number between 0 and 10,000 mm.');
  }
  if (
    !Number.isFinite(input.frequencyGhz) ||
    input.frequencyGhz <= 0 ||
    input.frequencyGhz > 10000
  ) {
    errors.push('Operating frequency f must be a positive number between 0 and 10,000 GHz.');
  }
  if (!Number.isInteger(input.mMax) || input.mMax < 0 || input.mMax > 25) {
    errors.push('Maximum index m_max must be an integer between 0 and 25.');
  }
  if (!Number.isInteger(input.nMax) || input.nMax < 0 || input.nMax > 25) {
    errors.push('Maximum index n_max must be an integer between 0 and 25.');
  }
  if (input.mMax === 0 && input.nMax === 0) {
    errors.push('At least one of m_max or n_max must be greater than 0 to generate valid modes.');
  }

  const epsilonR = input.epsilonR ?? 1.0;
  if (!Number.isFinite(epsilonR) || epsilonR < 1 || epsilonR > 100) {
    errors.push('Relative permittivity εr must be between 1.0 and 100.0.');
  }

  const degeneracyToleranceGhz = input.degeneracyToleranceGhz ?? 0.1;
  if (
    !Number.isFinite(degeneracyToleranceGhz) ||
    degeneracyToleranceGhz < 0 ||
    degeneracyToleranceGhz > 100
  ) {
    errors.push('Degeneracy tolerance must be between 0 and 100 GHz.');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    sanitized: {
      aMm: input.aMm,
      bMm: input.bMm,
      frequencyGhz: input.frequencyGhz,
      mMax: input.mMax,
      nMax: input.nMax,
      epsilonR,
      degeneracyToleranceGhz,
    },
  };
}

/**
 * Generates all valid, duplicate-free TE and TM mode records within [0..mMax] x [0..nMax].
 * - TE_mn: valid for all (m, n) != (0, 0)
 * - TM_mn: valid only for m >= 1 and n >= 1
 */
export function generateValidModes(
  input: Required<WaveguideInput>
): WaveguideModeRecord[] {
  const seenKeys = new Set<string>();
  const records: WaveguideModeRecord[] = [];

  for (let m = 0; m <= input.mMax; m += 1) {
    for (let n = 0; n <= input.nMax; n += 1) {
      // TE_mn valid when not both m=0 and n=0
      if (!(m === 0 && n === 0)) {
        const teKey = `TE-${m}-${n}`;
        if (!seenKeys.has(teKey)) {
          seenKeys.add(teKey);
          const fcGhz = computeCutoffFrequencyGhz(
            input.aMm,
            input.bMm,
            m,
            n,
            input.epsilonR
          );
          const lambdaCMm = computeCutoffWavelengthMm(input.aMm, input.bMm, m, n);
          const propagation = computePropagationParameters(
            'TE',
            fcGhz,
            input.frequencyGhz,
            input.epsilonR
          );

          records.push({
            id: `TE${m}${n}`,
            label: `TE${m}${n}`,
            type: 'TE',
            m,
            n,
            cutoffFrequencyGhz: fcGhz,
            cutoffWavelengthMm: lambdaCMm,
            rank: 0,
            propagation,
          });
        }
      }

      // TM_mn valid only when m >= 1 and n >= 1
      if (m >= 1 && n >= 1) {
        const tmKey = `TM-${m}-${n}`;
        if (!seenKeys.has(tmKey)) {
          seenKeys.add(tmKey);
          const fcGhz = computeCutoffFrequencyGhz(
            input.aMm,
            input.bMm,
            m,
            n,
            input.epsilonR
          );
          const lambdaCMm = computeCutoffWavelengthMm(input.aMm, input.bMm, m, n);
          const propagation = computePropagationParameters(
            'TM',
            fcGhz,
            input.frequencyGhz,
            input.epsilonR
          );

          records.push({
            id: `TM${m}${n}`,
            label: `TM${m}${n}`,
            type: 'TM',
            m,
            n,
            cutoffFrequencyGhz: fcGhz,
            cutoffWavelengthMm: lambdaCMm,
            rank: 0,
            propagation,
          });
        }
      }
    }
  }

  return records;
}

/**
 * Finds the propagating mode(s) with the highest phase velocity and lowest group velocity.
 */
export function findPropagationExtrema(
  propagatingModes: WaveguideModeRecord[]
): PropagationExtrema {
  if (propagatingModes.length === 0) {
    return { highestPhaseVelocity: [], lowestGroupVelocity: [] };
  }

  let maxVp = -Infinity;
  let minVg = Infinity;

  for (const mode of propagatingModes) {
    const vp = mode.propagation.phaseVelocityMPerS;
    const vg = mode.propagation.groupVelocityMPerS;
    if (vp !== null && vp > maxVp) {
      maxVp = vp;
    }
    if (vg !== null && vg < minVg) {
      minVg = vg;
    }
  }

  const relTol = 1e-9;
  const highestPhaseVelocity = propagatingModes.filter(
    (m) =>
      m.propagation.phaseVelocityMPerS !== null &&
      Math.abs(m.propagation.phaseVelocityMPerS - maxVp) <= maxVp * relTol
  );
  const lowestGroupVelocity = propagatingModes.filter(
    (m) =>
      m.propagation.groupVelocityMPerS !== null &&
      Math.abs(m.propagation.groupVelocityMPerS - minVg) <=
        Math.max(minVg, 1) * relTol
  );

  return { highestPhaseVelocity, lowestGroupVelocity };
}

/**
 * Performs complete rectangular waveguide analysis (Tasks A, B, C, E).
 */
export function analyzeWaveguide(rawInput: WaveguideInput): WaveguideAnalysisResult {
  const validation = validateWaveguideInput(rawInput);
  if (!validation.valid || !validation.sanitized) {
    throw new Error(validation.errors.join(' '));
  }
  const input = validation.sanitized;

  // Task A: Generate valid duplicate-free TE & TM mode records
  const generated = generateValidModes(input);

  // Task B: Sort modes in ascending cutoff order using custom Merge Sort
  const { sorted: sortedModes, metrics: sortMetrics } = mergeSortModes(generated);

  // Dominant mode(s): all modes sharing the lowest cutoff frequency
  const dominantModes: WaveguideModeRecord[] = [];
  if (sortedModes.length > 0) {
    const lowestFc = sortedModes[0].cutoffFrequencyGhz;
    for (const mode of sortedModes) {
      if (Math.abs(mode.cutoffFrequencyGhz - lowestFc) <= 1e-9) {
        dominantModes.push(mode);
      } else {
        break;
      }
    }
  }

  // First five modes in ascending cutoff order
  const firstFiveModes = sortedModes.slice(0, 5);

  // Task C: Binary search for modes propagating at operating frequency (f_c < f)
  const { matches: propagatingModes, trace: propagatingSearchTrace } =
    searchModesBelowFrequency(sortedModes, input.frequencyGhz);

  const extrema = findPropagationExtrema(propagatingModes);

  // Task B: Identical & nearly identical cutoff frequencies
  const degenerateGroups = findDegenerateModeGroups(
    sortedModes,
    input.degeneracyToleranceGhz
  );

  // Counts
  let teCount = 0;
  let tmCount = 0;
  for (const mode of sortedModes) {
    if (mode.type === 'TE') teCount += 1;
    else tmCount += 1;
  }

  // Single-mode operating bandwidth [fc_dominant, next strictly higher fc]
  const lowerGhz = dominantModes.length > 0 ? dominantModes[0].cutoffFrequencyGhz : null;
  let upperGhz: number | null = null;
  if (lowerGhz !== null) {
    const nextDistinct = sortedModes.find(
      (m) => m.cutoffFrequencyGhz > lowerGhz + 1e-6
    );
    upperGhz = nextDistinct ? nextDistinct.cutoffFrequencyGhz : null;
  }

  const isSingleModeOperating =
    dominantModes.length === 1 &&
    propagatingModes.length === 1 &&
    lowerGhz !== null &&
    input.frequencyGhz > lowerGhz &&
    (upperGhz === null || input.frequencyGhz <= upperGhz);

  const sqrtEps = Math.sqrt(input.epsilonR);

  return {
    input,
    constants: {
      speedOfLightMPerS: SPEED_OF_LIGHT,
      intrinsicImpedanceOhms: FREE_SPACE_IMPEDANCE,
      mediumVelocityMPerS: SPEED_OF_LIGHT / sqrtEps,
      mediumImpedanceOhms: FREE_SPACE_IMPEDANCE / sqrtEps,
    },
    totalModes: sortedModes.length,
    teCount,
    tmCount,
    propagatingCount: propagatingModes.length,
    evanescentCount: sortedModes.length - propagatingModes.length,
    dominantModes,
    firstFiveModes,
    sortedModes,
    propagatingModes,
    propagatingSearchTrace,
    extrema,
    degenerateGroups,
    sortMetrics,
    singleModeBandwidthGhz: {
      lowerGhz,
      upperGhz,
      isSingleModeOperating,
    },
  };
}

/**
 * Executes Task D searching and filtering queries over the sorted waveguide mode table.
 */
export function executeModeSearch(
  payload: SearchRequestPayload
): SearchResponsePayload {
  const analysis = analyzeWaveguide(payload.input);

  if (payload.queryType === 'exact') {
    const result = searchModeExact(analysis.sortedModes, payload.modeQuery ?? '');
    return {
      queryType: 'exact',
      matches: result.matches,
      trace: result.trace,
      normalizedQuery: result.normalizedQuery,
    };
  }

  if (payload.queryType === 'below') {
    const limit =
      payload.frequencyLimitGhz !== undefined &&
      Number.isFinite(payload.frequencyLimitGhz)
        ? payload.frequencyLimitGhz
        : analysis.input.frequencyGhz;
    if (limit <= 0) {
      throw new Error('Cutoff threshold frequency must be greater than 0 GHz.');
    }
    const result = searchModesBelowFrequency(analysis.sortedModes, limit);
    return {
      queryType: 'below',
      matches: result.matches,
      trace: result.trace,
    };
  }

  // range query
  const minVal = payload.minCutoffGhz ?? 0;
  const maxVal = payload.maxCutoffGhz ?? analysis.input.frequencyGhz;
  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal) || minVal < 0 || maxVal < 0) {
    throw new Error('Cutoff frequency range bounds must be non-negative numbers.');
  }
  const result = searchModesInCutoffRange(analysis.sortedModes, minVal, maxVal);
  return {
    queryType: 'range',
    matches: result.matches,
    trace: result.trace,
  };
}

/**
 * Generates CSV content for exporting the full waveguide analysis table.
 */
export function formatAnalysisCsv(analysis: WaveguideAnalysisResult): string {
  const header = [
    'Rank',
    'Mode',
    'Type',
    'm',
    'n',
    'Cutoff Frequency (GHz)',
    'Cutoff Wavelength (mm)',
    'Status',
    'Phase Constant beta (rad/m)',
    'Attenuation Constant alpha (Np/m)',
    'Phase Velocity vp (m/s)',
    'Group Velocity vg (m/s)',
    'TE Wave Impedance Z_TE (Ohms)',
    'TM Wave Impedance Z_TM (Ohms)',
    'Guide Wavelength (mm)',
  ];

  const rows = analysis.sortedModes.map((mode) => {
    const p = mode.propagation;
    return [
      mode.rank,
      mode.label,
      mode.type,
      mode.m,
      mode.n,
      mode.cutoffFrequencyGhz.toFixed(6),
      mode.cutoffWavelengthMm.toFixed(4),
      p.status,
      p.phaseConstantRadPerM !== null ? p.phaseConstantRadPerM.toFixed(6) : '',
      p.attenuationConstantNpPerM !== null ? p.attenuationConstantNpPerM.toFixed(6) : '',
      p.phaseVelocityMPerS !== null ? p.phaseVelocityMPerS.toExponential(6) : '',
      p.groupVelocityMPerS !== null ? p.groupVelocityMPerS.toExponential(6) : '',
      p.teWaveImpedanceOhms !== null ? p.teWaveImpedanceOhms.toFixed(4) : '',
      p.tmWaveImpedanceOhms !== null ? p.tmWaveImpedanceOhms.toFixed(4) : '',
      p.guideWavelengthMm !== null ? p.guideWavelengthMm.toFixed(4) : '',
    ].join(',');
  });

  return [header.join(','), ...rows].join('\n');
}

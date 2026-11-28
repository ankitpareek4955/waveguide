import type { ModeType, PropagationParameters, WaveguidePreset } from './types';

/** Speed of light in vacuum (m/s) */
export const SPEED_OF_LIGHT = 2.99792458e8;

/** Free-space intrinsic wave impedance eta_0 = sqrt(mu_0 / eps_0) (Ohms) */
export const FREE_SPACE_IMPEDANCE = 376.730313668;

/** Standard EIA rectangular waveguide presets + degenerate square geometry */
export const WAVEGUIDE_PRESETS: WaveguidePreset[] = [
  {
    id: 'wr90',
    name: 'WR-90 (X-Band)',
    band: '8.2 – 12.4 GHz',
    aMm: 22.86,
    bMm: 10.16,
    recommendedFreqGhz: 10.0,
    description: 'Standard X-band radar & microwave laboratory waveguide (0.900 × 0.400 in).',
  },
  {
    id: 'wr62',
    name: 'WR-62 (Ku-Band)',
    band: '12.4 – 18.0 GHz',
    aMm: 15.7988,
    bMm: 7.8994,
    recommendedFreqGhz: 15.0,
    description: 'Ku-band satellite communications waveguide with exact 2:1 aspect ratio.',
  },
  {
    id: 'wr42',
    name: 'WR-42 (K-Band)',
    band: '18.0 – 26.5 GHz',
    aMm: 10.668,
    bMm: 4.318,
    recommendedFreqGhz: 22.0,
    description: 'K-band high-frequency instrumentation waveguide.',
  },
  {
    id: 'wr28',
    name: 'WR-28 (Ka-Band)',
    band: '26.5 – 40.0 GHz',
    aMm: 7.112,
    bMm: 3.556,
    recommendedFreqGhz: 35.0,
    description: 'Millimeter-wave Ka-band waveguide for 5G backhaul and satcom.',
  },
  {
    id: 'square20',
    name: 'Square 20 × 20 mm',
    band: 'Degenerate Study',
    aMm: 20.0,
    bMm: 20.0,
    recommendedFreqGhz: 12.0,
    description: 'Symmetric cross-section producing co-dominant TE10/TE01 and higher-order degeneracies.',
  },
];

/**
 * Computes cutoff frequency f_c (GHz) for mode (m, n) in a rectangular waveguide
 * of dimensions aMm (mm) × bMm (mm) filled with dielectric epsilonR.
 *
 * f_c = (c / (2 * sqrt(epsilon_r))) * sqrt((m / a)^2 + (n / b)^2)
 */
export function computeCutoffFrequencyGhz(
  aMm: number,
  bMm: number,
  m: number,
  n: number,
  epsilonR: number = 1.0
): number {
  const aM = aMm * 1e-3;
  const bM = bMm * 1e-3;
  const v = SPEED_OF_LIGHT / Math.sqrt(epsilonR);
  const kCutoffOverPi = Math.sqrt((m / aM) ** 2 + (n / bM) ** 2);
  const fcHz = (v / 2) * kCutoffOverPi;
  return fcHz / 1e9;
}

/**
 * Computes cutoff wavelength lambda_c (mm) = 2 / sqrt((m/a)^2 + (n/b)^2)
 */
export function computeCutoffWavelengthMm(
  aMm: number,
  bMm: number,
  m: number,
  n: number
): number {
  const denom = Math.sqrt((m / aMm) ** 2 + (n / bMm) ** 2);
  if (denom === 0) return Infinity;
  return 2 / denom;
}

/**
 * Computes all propagation parameters for a mode at operating frequency f (GHz).
 * Modes with f <= f_c are classified as Evanescent.
 */
export function computePropagationParameters(
  type: ModeType,
  cutoffFrequencyGhz: number,
  operatingFrequencyGhz: number,
  epsilonR: number = 1.0
): PropagationParameters {
  const sqrtEps = Math.sqrt(epsilonR);
  const v = SPEED_OF_LIGHT / sqrtEps;
  const eta = FREE_SPACE_IMPEDANCE / sqrtEps;
  const fHz = operatingFrequencyGhz * 1e9;
  const k = (2 * Math.PI * fHz) / v;
  const cutoffRatio = cutoffFrequencyGhz / operatingFrequencyGhz;

  // Strictly above cutoff for propagating power transfer (f > f_c)
  if (operatingFrequencyGhz > cutoffFrequencyGhz && cutoffRatio < 1) {
    const radical = Math.sqrt(1 - cutoffRatio * cutoffRatio);
    const beta = k * radical;
    const phaseVelocity = v / radical;
    const groupVelocity = v * radical;
    const teImpedance = type === 'TE' ? eta / radical : null;
    const tmImpedance = type === 'TM' ? eta * radical : null;
    const guideWavelengthMm = ((2 * Math.PI) / beta) * 1e3;

    return {
      status: 'Propagating',
      phaseConstantRadPerM: beta,
      attenuationConstantNpPerM: null,
      phaseVelocityMPerS: phaseVelocity,
      groupVelocityMPerS: groupVelocity,
      teWaveImpedanceOhms: teImpedance,
      tmWaveImpedanceOhms: tmImpedance,
      guideWavelengthMm,
      cutoffRatio,
    };
  }

  // At or below cutoff -> Evanescent
  const evanRadical = Math.sqrt(Math.max(0, cutoffRatio * cutoffRatio - 1));
  const alpha = k * evanRadical;

  return {
    status: 'Evanescent',
    phaseConstantRadPerM: null,
    attenuationConstantNpPerM: alpha,
    phaseVelocityMPerS: null,
    groupVelocityMPerS: null,
    teWaveImpedanceOhms: null,
    tmWaveImpedanceOhms: null,
    guideWavelengthMm: null,
    cutoffRatio,
  };
}

/**
 * Evaluates normalized transverse electric field (Ex, Ey) and longitudinal component (Hz for TE, Ez for TM)
 * at normalized coordinates u = x/a in [0, 1] and v = y/b in [0, 1] for cross-section visualization.
 */
export function evaluateTransverseField(
  type: ModeType,
  m: number,
  n: number,
  aMm: number,
  bMm: number,
  u: number,
  v: number
): { ex: number; ey: number; scalar: number; magnitude: number } {
  const mPi = m * Math.PI;
  const nPi = n * Math.PI;
  const kx = mPi / aMm;
  const ky = nPi / bMm;
  const kcSq = kx * kx + ky * ky;

  if (kcSq === 0) {
    return { ex: 0, ey: 0, scalar: 0, magnitude: 0 };
  }

  const invKc = 1 / Math.sqrt(kcSq);

  if (type === 'TE') {
    // Hz ~ cos(m*pi*u) * cos(n*pi*v)
    // Ex ~ +(n*pi/b) * cos(m*pi*u) * sin(n*pi*v)
    // Ey ~ -(m*pi/a) * sin(m*pi*u) * cos(n*pi*v)
    const scalar = Math.cos(mPi * u) * Math.cos(nPi * v);
    const ex = ky * invKc * Math.cos(mPi * u) * Math.sin(nPi * v);
    const ey = -kx * invKc * Math.sin(mPi * u) * Math.cos(nPi * v);
    const magnitude = Math.sqrt(ex * ex + ey * ey);
    return { ex, ey, scalar, magnitude };
  } else {
    // TM: Ez ~ sin(m*pi*u) * sin(n*pi*v)
    // Ex ~ -(m*pi/a) * cos(m*pi*u) * sin(n*pi*v)
    // Ey ~ -(n*pi/b) * sin(m*pi*u) * cos(n*pi*v)
    const scalar = Math.sin(mPi * u) * Math.sin(nPi * v);
    const ex = -kx * invKc * Math.cos(mPi * u) * Math.sin(nPi * v);
    const ey = -ky * invKc * Math.sin(mPi * u) * Math.cos(nPi * v);
    const magnitude = Math.sqrt(ex * ex + ey * ey);
    return { ex, ey, scalar, magnitude };
  }
}

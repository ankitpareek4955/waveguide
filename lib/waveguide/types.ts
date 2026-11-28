export type ModeType = 'TE' | 'TM';

export type PropagationStatus = 'Propagating' | 'Evanescent';

export interface WaveguideInput {
  /** Broad dimension a in millimeters (mm) */
  aMm: number;
  /** Narrow dimension b in millimeters (mm) */
  bMm: number;
  /** Operating frequency f in gigahertz (GHz) */
  frequencyGhz: number;
  /** Maximum mode index m (0 <= m <= mMax) */
  mMax: number;
  /** Maximum mode index n (0 <= n <= nMax) */
  nMax: number;
  /** Relative permittivity of dielectric fill (default 1.0 for air-filled) */
  epsilonR?: number;
  /** Tolerance in GHz for identifying nearly identical cutoff frequencies */
  degeneracyToleranceGhz?: number;
}

export interface WaveguidePreset {
  id: string;
  name: string;
  band: string;
  aMm: number;
  bMm: number;
  recommendedFreqGhz: number;
  description: string;
}

export interface PropagationParameters {
  status: PropagationStatus;
  /** Phase constant beta (rad/m) when propagating, null when evanescent */
  phaseConstantRadPerM: number | null;
  /** Attenuation constant alpha (Np/m) when evanescent, null when propagating */
  attenuationConstantNpPerM: number | null;
  /** Phase velocity vp (m/s) when propagating, null when evanescent */
  phaseVelocityMPerS: number | null;
  /** Group velocity vg (m/s) when propagating, null when evanescent */
  groupVelocityMPerS: number | null;
  /** TE wave impedance Z_TE (Ohms) for propagating TE modes, null otherwise */
  teWaveImpedanceOhms: number | null;
  /** TM wave impedance Z_TM (Ohms) for propagating TM modes, null otherwise */
  tmWaveImpedanceOhms: number | null;
  /** Guide wavelength lambda_g (mm) when propagating, null when evanescent */
  guideWavelengthMm: number | null;
  /** Normalized cutoff ratio fc / f */
  cutoffRatio: number;
}

export interface WaveguideModeRecord {
  /** Canonical unique key e.g. "TE10", "TM11" */
  id: string;
  /** Display label e.g. "TE10", "TM11" */
  label: string;
  type: ModeType;
  m: number;
  n: number;
  /** Cutoff frequency in GHz */
  cutoffFrequencyGhz: number;
  /** Cutoff wavelength lambda_c in mm */
  cutoffWavelengthMm: number;
  /** 1-based rank in ascending cutoff order (assigned after sorting) */
  rank: number;
  /** Propagation characteristics at the specified operating frequency */
  propagation: PropagationParameters;
}

export interface DegenerateGroup {
  id: string;
  kind: 'exact' | 'near';
  minCutoffGhz: number;
  maxCutoffGhz: number;
  spreadGhz: number;
  modes: Array<{
    id: string;
    label: string;
    type: ModeType;
    m: number;
    n: number;
    cutoffFrequencyGhz: number;
    status: PropagationStatus;
  }>;
}

export interface SortMetrics {
  algorithm: 'Merge Sort';
  itemCount: number;
  comparisons: number;
  writes: number;
  recursionDepth: number;
  timeComplexityBest: string;
  timeComplexityAverage: string;
  timeComplexityWorst: string;
  spaceComplexity: string;
  stable: boolean;
  recurrence: string;
  explanation: string;
}

export interface SearchTrace {
  algorithm: string;
  timeComplexity: string;
  spaceComplexity: string;
  comparisons: number;
  scannedCount: number;
  matchedCount: number;
  summary: string;
}

export interface PropagationExtrema {
  /** Mode(s) with highest phase velocity among propagating modes */
  highestPhaseVelocity: WaveguideModeRecord[];
  /** Mode(s) with lowest group velocity among propagating modes */
  lowestGroupVelocity: WaveguideModeRecord[];
}

export interface WaveguideAnalysisResult {
  input: Required<WaveguideInput>;
  constants: {
    speedOfLightMPerS: number;
    intrinsicImpedanceOhms: number;
    mediumVelocityMPerS: number;
    mediumImpedanceOhms: number;
  };
  totalModes: number;
  teCount: number;
  tmCount: number;
  propagatingCount: number;
  evanescentCount: number;
  /** Dominant mode(s) — lowest cutoff frequency (can have 2 if a === b) */
  dominantModes: WaveguideModeRecord[];
  /** First five modes in ascending cutoff order */
  firstFiveModes: WaveguideModeRecord[];
  /** All valid modes sorted in ascending order of cutoff frequency */
  sortedModes: WaveguideModeRecord[];
  /** Propagating modes found via binary search upper-bound */
  propagatingModes: WaveguideModeRecord[];
  /** Propagating search trace */
  propagatingSearchTrace: SearchTrace;
  /** Extrema among propagating modes */
  extrema: PropagationExtrema;
  /** Exact and near-identical cutoff frequency groups */
  degenerateGroups: DegenerateGroup[];
  /** Sorting algorithm metrics and complexity analysis */
  sortMetrics: SortMetrics;
  /** Single-mode operating bandwidth [fc_dominant, fc_second_distinct] */
  singleModeBandwidthGhz: {
    lowerGhz: number | null;
    upperGhz: number | null;
    isSingleModeOperating: boolean;
  };
}

export type SearchQueryType = 'exact' | 'below' | 'range';

export interface SearchRequestPayload {
  input: WaveguideInput;
  queryType: SearchQueryType;
  modeQuery?: string;
  frequencyLimitGhz?: number;
  minCutoffGhz?: number;
  maxCutoffGhz?: number;
}

export interface SearchResponsePayload {
  queryType: SearchQueryType;
  matches: WaveguideModeRecord[];
  trace: SearchTrace;
  normalizedQuery?: string;
}

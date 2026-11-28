import type {
  DegenerateGroup,
  SearchTrace,
  SortMetrics,
  WaveguideModeRecord,
} from './types';

/**
 * Deterministic comparator for ordering waveguide modes by ascending cutoff frequency.
 * Tie-breaker ensures consistent ordering for degenerate modes:
 *   1. cutoffFrequencyGhz ascending (with floating-point epsilon tolerance)
 *   2. TE before TM
 *   3. m ascending
 *   4. n ascending
 */
export function compareModesByCutoff(
  a: WaveguideModeRecord,
  b: WaveguideModeRecord
): number {
  const diff = a.cutoffFrequencyGhz - b.cutoffFrequencyGhz;
  if (Math.abs(diff) > 1e-12) {
    return diff;
  }
  if (a.type !== b.type) {
    return a.type === 'TE' ? -1 : 1;
  }
  if (a.m !== b.m) {
    return a.m - b.m;
  }
  return a.n - b.n;
}

/**
 * Explicit top-down Merge Sort implementation (no Array.prototype.sort)
 * with instrumentation for comparisons, writes, and recursion depth.
 *
 * Time Complexity: O(N log N) in best, average, and worst cases.
 * Space Complexity: O(N) auxiliary buffer for merging.
 * Stability: Stable.
 */
export function mergeSortModes(records: WaveguideModeRecord[]): {
  sorted: WaveguideModeRecord[];
  metrics: SortMetrics;
} {
  let comparisons = 0;
  let writes = 0;
  let maxDepth = 0;

  function merge(
    left: WaveguideModeRecord[],
    right: WaveguideModeRecord[]
  ): WaveguideModeRecord[] {
    const merged: WaveguideModeRecord[] = new Array(left.length + right.length);
    let i = 0;
    let j = 0;
    let k = 0;

    while (i < left.length && j < right.length) {
      comparisons += 1;
      if (compareModesByCutoff(left[i], right[j]) <= 0) {
        merged[k++] = left[i++];
      } else {
        merged[k++] = right[j++];
      }
      writes += 1;
    }

    while (i < left.length) {
      merged[k++] = left[i++];
      writes += 1;
    }

    while (j < right.length) {
      merged[k++] = right[j++];
      writes += 1;
    }

    return merged;
  }

  function sortRecursive(
    arr: WaveguideModeRecord[],
    depth: number
  ): WaveguideModeRecord[] {
    if (depth > maxDepth) {
      maxDepth = depth;
    }
    if (arr.length <= 1) {
      return arr.slice();
    }

    const mid = Math.floor(arr.length / 2);
    const left = sortRecursive(arr.slice(0, mid), depth + 1);
    const right = sortRecursive(arr.slice(mid), depth + 1);
    return merge(left, right);
  }

  const sortedRaw = sortRecursive(records, 0);
  const sorted = sortedRaw.map((record, idx) => ({
    ...record,
    rank: idx + 1,
  }));

  const metrics: SortMetrics = {
    algorithm: 'Merge Sort',
    itemCount: records.length,
    comparisons,
    writes,
    recursionDepth: maxDepth,
    timeComplexityBest: 'O(N log N)',
    timeComplexityAverage: 'O(N log N)',
    timeComplexityWorst: 'O(N log N)',
    spaceComplexity: 'O(N)',
    stable: true,
    recurrence: 'T(N) = 2T(N/2) + Θ(N)',
    explanation:
      'Merge Sort recursively divides the mode array into two halves until single-element subarrays remain, then merges adjacent sorted halves in linear time. Because every level performs at most N comparisons across log₂(N) levels, it guarantees O(N log N) performance even on degenerate or nearly-sorted mode lists while preserving relative order (stability) among equal-cutoff modes.',
  };

  return { sorted, metrics };
}

/**
 * Builds an O(1) Hash Map index keyed by normalized mode identifier (e.g. "TE10", "TM11").
 */
export function buildModeHashIndex(
  sortedModes: WaveguideModeRecord[]
): Map<string, WaveguideModeRecord> {
  const map = new Map<string, WaveguideModeRecord>();
  for (const mode of sortedModes) {
    map.set(mode.id.toUpperCase(), mode);
  }
  return map;
}

/**
 * Normalizes user mode query strings such as "te 1,0", "TE_10", "tm11" -> "TE10", "TM11".
 */
export function normalizeModeQuery(raw: string): string {
  const trimmed = raw.trim().toUpperCase();
  const match = trimmed.match(/^(TE|TM)\s*[_\-\s]*(\d+)\s*[,_\-\s]*(\d+)$/);
  if (match) {
    return `${match[1]}${Number.parseInt(match[2], 10)}${Number.parseInt(match[3], 10)}`;
  }
  return trimmed.replace(/[\s,_\-]+/g, '');
}

/**
 * Searches for a particular mode (e.g., "TE10" or "TM11") using O(1) Hash Map lookup.
 */
export function searchModeExact(
  sortedModes: WaveguideModeRecord[],
  rawQuery: string
): {
  matches: WaveguideModeRecord[];
  trace: SearchTrace;
  normalizedQuery: string;
} {
  const normalizedQuery = normalizeModeQuery(rawQuery);
  const index = buildModeHashIndex(sortedModes);

  if (!normalizedQuery) {
    return {
      matches: [],
      normalizedQuery,
      trace: {
        algorithm: 'Hash Table Lookup (Map)',
        timeComplexity: 'O(1)',
        spaceComplexity: 'O(N)',
        comparisons: 0,
        scannedCount: 0,
        matchedCount: 0,
        summary: 'Enter a mode designation such as TE10, TE20, or TM11.',
      },
    };
  }

  // Exact match in O(1)
  const exact = index.get(normalizedQuery);
  if (exact) {
    return {
      matches: [exact],
      normalizedQuery,
      trace: {
        algorithm: 'Hash Table Lookup (Map)',
        timeComplexity: 'O(1)',
        spaceComplexity: 'O(N)',
        comparisons: 1,
        scannedCount: 1,
        matchedCount: 1,
        summary: `Direct hash hit for ${exact.label} (rank #${exact.rank}) in 1 bucket probe.`,
      },
    };
  }

  // If no exact match, check prefix/substring linear scan so partial queries like "TM1" still help
  let comparisons = 1;
  const partialMatches: WaveguideModeRecord[] = [];
  for (const mode of sortedModes) {
    comparisons += 1;
    if (mode.id.toUpperCase().includes(normalizedQuery)) {
      partialMatches.push(mode);
    }
  }

  return {
    matches: partialMatches,
    normalizedQuery,
    trace: {
      algorithm:
        partialMatches.length > 0
          ? 'Hash Lookup + Linear Prefix Fallback'
          : 'Hash Table Lookup (Map)',
      timeComplexity: partialMatches.length > 0 ? 'O(N)' : 'O(1)',
      spaceComplexity: 'O(N)',
      comparisons,
      scannedCount: sortedModes.length,
      matchedCount: partialMatches.length,
      summary:
        partialMatches.length > 0
          ? `No exact mode "${normalizedQuery}"; fallback scan found ${partialMatches.length} partial match(es).`
          : `Mode "${normalizedQuery}" is outside the current index bounds or invalid (e.g. TE00, TM10, TM01 do not exist).`,
    },
  };
}

/**
 * Binary Search lower-bound: returns the first index where cutoffFrequencyGhz >= targetGhz.
 */
function lowerBoundCutoff(
  sortedModes: WaveguideModeRecord[],
  targetGhz: number
): { index: number; comparisons: number } {
  let lo = 0;
  let hi = sortedModes.length;
  let comparisons = 0;

  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    comparisons += 1;
    if (sortedModes[mid].cutoffFrequencyGhz < targetGhz - 1e-12) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }

  return { index: lo, comparisons };
}

/**
 * Binary Search upper-bound: returns the first index where cutoffFrequencyGhz > targetGhz.
 */
function upperBoundCutoff(
  sortedModes: WaveguideModeRecord[],
  targetGhz: number
): { index: number; comparisons: number } {
  let lo = 0;
  let hi = sortedModes.length;
  let comparisons = 0;

  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    comparisons += 1;
    if (sortedModes[mid].cutoffFrequencyGhz <= targetGhz + 1e-12) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }

  return { index: lo, comparisons };
}

/**
 * Finds all modes whose cutoff frequency is strictly below `frequencyLimitGhz` (f_c < f)
 * using Binary Search on the Merge-Sorted cutoff array in O(log N + K) time.
 */
export function searchModesBelowFrequency(
  sortedModes: WaveguideModeRecord[],
  frequencyLimitGhz: number
): {
  matches: WaveguideModeRecord[];
  trace: SearchTrace;
} {
  // Lower bound of frequencyLimitGhz gives count of elements strictly less than frequencyLimitGhz
  const { index: boundIdx, comparisons } = lowerBoundCutoff(
    sortedModes,
    frequencyLimitGhz
  );
  const matches = sortedModes.slice(0, boundIdx);

  return {
    matches,
    trace: {
      algorithm: 'Binary Search (Lower Bound)',
      timeComplexity: 'O(log N + K)',
      spaceComplexity: 'O(K)',
      comparisons,
      scannedCount: comparisons,
      matchedCount: matches.length,
      summary: `Located cutoff boundary f_c < ${frequencyLimitGhz.toFixed(3)} GHz in ${comparisons} binary comparisons; returned ${matches.length} mode(s).`,
    },
  };
}

/**
 * Finds all modes whose cutoff frequencies lie within [minCutoffGhz, maxCutoffGhz] inclusive
 * using dual Binary Search (lowerBound + upperBound) in O(log N + K) time.
 */
export function searchModesInCutoffRange(
  sortedModes: WaveguideModeRecord[],
  minCutoffGhz: number,
  maxCutoffGhz: number
): {
  matches: WaveguideModeRecord[];
  trace: SearchTrace;
} {
  const low = Math.min(minCutoffGhz, maxCutoffGhz);
  const high = Math.max(minCutoffGhz, maxCutoffGhz);

  const startSearch = lowerBoundCutoff(sortedModes, low);
  const endSearch = upperBoundCutoff(sortedModes, high);
  const totalComparisons = startSearch.comparisons + endSearch.comparisons;

  const matches = sortedModes.slice(startSearch.index, endSearch.index);

  return {
    matches,
    trace: {
      algorithm: 'Dual Binary Search (Range Query)',
      timeComplexity: 'O(log N + K)',
      spaceComplexity: 'O(K)',
      comparisons: totalComparisons,
      scannedCount: totalComparisons,
      matchedCount: matches.length,
      summary: `Resolved range [${low.toFixed(3)}, ${high.toFixed(3)}] GHz in ${totalComparisons} binary comparisons (${matches.length} mode(s) matched).`,
    },
  };
}

/**
 * Identifies modes with identical (exact degenerate, diff <= 1e-6 GHz) or
 * nearly identical cutoff frequencies (diff <= toleranceGhz) via a linear sweep
 * over the sorted mode array in O(N) time.
 */
export function findDegenerateModeGroups(
  sortedModes: WaveguideModeRecord[],
  toleranceGhz: number = 0.1
): DegenerateGroup[] {
  const groups: DegenerateGroup[] = [];
  if (sortedModes.length < 2) return groups;

  const EXACT_EPS = 1e-6;
  let i = 0;

  while (i < sortedModes.length) {
    let j = i + 1;
    // Cluster consecutive modes whose cutoff frequencies stay within toleranceGhz of the previous mode
    while (
      j < sortedModes.length &&
      sortedModes[j].cutoffFrequencyGhz - sortedModes[j - 1].cutoffFrequencyGhz <=
        toleranceGhz + 1e-12
    ) {
      j += 1;
    }

    if (j - i >= 2) {
      const cluster = sortedModes.slice(i, j);
      const minCutoff = cluster[0].cutoffFrequencyGhz;
      const maxCutoff = cluster[cluster.length - 1].cutoffFrequencyGhz;
      const spread = maxCutoff - minCutoff;
      const kind: 'exact' | 'near' = spread <= EXACT_EPS ? 'exact' : 'near';

      groups.push({
        id: `deg-${i}-${cluster.map((m) => m.id).join('-')}`,
        kind,
        minCutoffGhz: minCutoff,
        maxCutoffGhz: maxCutoff,
        spreadGhz: spread,
        modes: cluster.map((m) => ({
          id: m.id,
          label: m.label,
          type: m.type,
          m: m.m,
          n: m.n,
          cutoffFrequencyGhz: m.cutoffFrequencyGhz,
          status: m.propagation.status,
        })),
      });
    }

    i = j;
  }

  return groups;
}

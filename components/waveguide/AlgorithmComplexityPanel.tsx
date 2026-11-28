'use client';

import React from 'react';
import type { WaveguideAnalysisResult } from '@/lib/waveguide/types';

interface AlgorithmComplexityPanelProps {
  analysis: WaveguideAnalysisResult;
}

export default function AlgorithmComplexityPanel({
  analysis,
}: AlgorithmComplexityPanelProps) {
  const { sortMetrics, propagatingSearchTrace } = analysis;

  return (
    <section
      id="algorithms"
      aria-label="Data structures and sorting algorithm complexity"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-5"
    >
      <div className="pb-4 border-b border-slate-100">
        <h2 className="text-base font-semibold text-slate-900">
          Data Structures &amp; Algorithm Complexity Analysis
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Implementation architecture and runtime complexity for mode generation, sorting, and searching.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Merge Sort Complexity & Live Empirical Metrics */}
        <div className="lg:col-span-7 space-y-4">
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-900">
              Sorting Algorithm: {sortMetrics.algorithm}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {sortMetrics.explanation}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] text-slate-500">Best / Avg / Worst</div>
              <div className="font-mono text-sm font-semibold text-slate-900 mt-1">
                {sortMetrics.timeComplexityWorst}
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] text-slate-500">Auxiliary Space</div>
              <div className="font-mono text-sm font-semibold text-slate-900 mt-1">
                {sortMetrics.spaceComplexity}
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] text-slate-500">Comparisons (N={sortMetrics.itemCount})</div>
              <div className="font-mono text-sm font-semibold text-blue-700 tabular-nums mt-1">
                {sortMetrics.comparisons}
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] text-slate-500">Merge Writes · Depth</div>
              <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums mt-1">
                {sortMetrics.writes} · d={sortMetrics.recursionDepth}
              </div>
            </div>
          </div>

          <div className="text-xs font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-3.5 py-2.5">
            Recurrence: {sortMetrics.recurrence} · Stability: Stable (preserves TE before TM order on exact degeneracies)
          </div>
        </div>

        {/* Right: Data Structures Matrix */}
        <div className="lg:col-span-5 space-y-3 border-t lg:border-t-0 lg:border-l border-slate-200 pt-4 lg:pt-0 lg:pl-6">
          <h3 className="text-sm font-semibold text-slate-900">
            Core Data Structures Used
          </h3>
          <dl className="divide-y divide-slate-100 text-xs">
            <div className="py-2.5 flex flex-col gap-0.5">
              <dt className="font-mono font-semibold text-slate-900">
                WaveguideModeRecord (Object / Struct)
              </dt>
              <dd className="text-slate-600">
                Encapsulates mode type, (m, n), cutoff f_c, λ_c, rank, and nested PropagationParameters record.
              </dd>
            </div>
            <div className="py-2.5 flex flex-col gap-0.5">
              <dt className="font-mono font-semibold text-slate-900">
                WaveguideModeRecord[] (Contiguous Array)
              </dt>
              <dd className="text-slate-600">
                Stores all generated modes sorted by ascending f_c, enabling O(log N) binary searches.
              </dd>
            </div>
            <div className="py-2.5 flex flex-col gap-0.5">
              <dt className="font-mono font-semibold text-slate-900">
                Set&lt;string&gt; (Deduplication Hash Set)
              </dt>
              <dd className="text-slate-600">
                Enforces unique composite mode keys (e.g. TE-1-0, TM-1-1) in O(1) expected time during generation.
              </dd>
            </div>
            <div className="py-2.5 flex flex-col gap-0.5">
              <dt className="font-mono font-semibold text-slate-900">
                Map&lt;string, Record&gt; &amp; Binary Search
              </dt>
              <dd className="text-slate-600">
                O(1) exact lookup for TE10/TM11; O(log N + K) propagating &amp; range search ({propagatingSearchTrace.comparisons} comparisons for current f).
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}

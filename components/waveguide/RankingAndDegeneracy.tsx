'use client';

import React from 'react';
import type { WaveguideAnalysisResult } from '@/lib/waveguide/types';
import { formatGhz, formatMm } from './formatters';

interface RankingAndDegeneracyProps {
  analysis: WaveguideAnalysisResult;
  selectedModeId: string;
  onSelectMode: (modeId: string) => void;
}

export default function RankingAndDegeneracy({
  analysis,
  selectedModeId,
  onSelectMode,
}: RankingAndDegeneracyProps) {
  return (
    <section
      aria-label="Mode ranking and degeneracy detection"
      className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
    >
      {/* First Five Modes in Ascending Cutoff Order */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              First Five Modes (Ascending Cutoff)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ranked via Merge Sort by cutoff frequency f_c. Select any row to inspect its field profile.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            Showing {analysis.firstFiveModes.length} of {analysis.totalModes}
          </span>
        </div>

        <div className="overflow-x-auto mt-2">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 font-medium">
                <th className="py-2.5 pr-3">Rank</th>
                <th className="py-2.5 px-3">Mode</th>
                <th className="py-2.5 px-3">Indices (m, n)</th>
                <th className="py-2.5 px-3 text-right">f_c (GHz)</th>
                <th className="py-2.5 px-3 text-right">λ_c (mm)</th>
                <th className="py-2.5 pl-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {analysis.firstFiveModes.map((mode) => {
                const isSelected = mode.id === selectedModeId;
                const isDominant = analysis.dominantModes.some(
                  (d) => d.id === mode.id
                );
                return (
                  <tr
                    key={mode.id}
                    className={`transition-colors ${
                      isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2.5 pr-3 font-mono text-xs text-slate-500 tabular-nums">
                      #{mode.rank}
                    </td>
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => onSelectMode(mode.id)}
                        className="font-mono font-semibold text-slate-900 hover:text-blue-700 cursor-pointer"
                      >
                        {mode.label}
                      </button>
                      {isDominant && (
                        <span className="ml-2 text-xs text-blue-700 font-medium">
                          · Dominant
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-slate-600 tabular-nums">
                      ({mode.m}, {mode.n})
                    </td>
                    <td className="py-2.5 px-3 font-mono text-sm text-slate-900 text-right tabular-nums">
                      {formatGhz(mode.cutoffFrequencyGhz)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-slate-600 text-right tabular-nums">
                      {formatMm(mode.cutoffWavelengthMm)}
                    </td>
                    <td className="py-2.5 pl-3 text-right text-xs font-medium whitespace-nowrap">
                      {mode.propagation.status === 'Propagating' ? (
                        <span className="text-emerald-700">● Propagating</span>
                      ) : (
                        <span className="text-amber-700">× Evanescent</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Degenerate & Near-Degenerate Cutoff Groups */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Identical &amp; Near-Identical Cutoffs
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Degenerate and clustered modes within Δf_c ≤ {analysis.input.degeneracyToleranceGhz.toFixed(2)} GHz.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {analysis.degenerateGroups.length} group(s)
          </span>
        </div>

        {analysis.degenerateGroups.length === 0 ? (
          <div className="flex-1 flex items-center justify-center py-8 text-xs text-slate-500 text-center">
            No identical or near-identical cutoff groups detected within Δf_c ≤{' '}
            {analysis.input.degeneracyToleranceGhz} GHz.
          </div>
        ) : (
          <div className="mt-3 space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
            {analysis.degenerateGroups.slice(0, 12).map((group) => (
              <div
                key={group.id}
                className="py-2.5 border-b border-slate-100 last:border-b-0 flex flex-col gap-1"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    {group.modes.map((m, idx) => (
                      <React.Fragment key={m.id}>
                        <button
                          type="button"
                          onClick={() => onSelectMode(m.id)}
                          className="font-mono text-sm font-semibold text-slate-900 hover:text-blue-700 cursor-pointer"
                        >
                          {m.label}
                        </button>
                        {idx < group.modes.length - 1 && (
                          <span className="text-slate-300" aria-hidden="true">
                            /
                          </span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                  <span
                    className={`text-xs font-medium whitespace-nowrap ${
                      group.kind === 'exact'
                        ? 'text-blue-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {group.kind === 'exact' ? 'Exact Degenerate' : 'Near-Identical'}
                  </span>
                </div>
                <div className="text-xs font-mono text-slate-500 tabular-nums">
                  {group.kind === 'exact'
                    ? `f_c = ${formatGhz(group.minCutoffGhz)} GHz · Δf_c = 0.000 GHz`
                    : `f_c = ${formatGhz(group.minCutoffGhz)} – ${formatGhz(group.maxCutoffGhz)} GHz · Δf_c = ${formatGhz(group.spreadGhz)} GHz`}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

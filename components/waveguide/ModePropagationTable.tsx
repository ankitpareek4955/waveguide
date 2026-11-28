'use client';

import React, { useMemo, useState } from 'react';
import type { WaveguideAnalysisResult } from '@/lib/waveguide/types';
import {
  formatGhz,
  formatOhms,
  formatRadPerM,
  formatVelocity1e8,
} from './formatters';

interface ModePropagationTableProps {
  analysis: WaveguideAnalysisResult;
  selectedModeId: string;
  onSelectMode: (modeId: string) => void;
}

type TableFilter = 'all' | 'propagating' | 'evanescent' | 'TE' | 'TM';

export default function ModePropagationTable({
  analysis,
  selectedModeId,
  onSelectMode,
}: ModePropagationTableProps) {
  const [filter, setFilter] = useState<TableFilter>('all');

  const filteredModes = useMemo(() => {
    switch (filter) {
      case 'propagating':
        return analysis.sortedModes.filter(
          (m) => m.propagation.status === 'Propagating'
        );
      case 'evanescent':
        return analysis.sortedModes.filter(
          (m) => m.propagation.status === 'Evanescent'
        );
      case 'TE':
        return analysis.sortedModes.filter((m) => m.type === 'TE');
      case 'TM':
        return analysis.sortedModes.filter((m) => m.type === 'TM');
      default:
        return analysis.sortedModes;
    }
  }, [analysis.sortedModes, filter]);

  const filterButtons: Array<{ id: TableFilter; label: string; count: number }> = [
    { id: 'all', label: 'All Modes', count: analysis.totalModes },
    { id: 'propagating', label: 'Propagating', count: analysis.propagatingCount },
    { id: 'evanescent', label: 'Evanescent', count: analysis.evanescentCount },
    { id: 'TE', label: 'TE Modes', count: analysis.teCount },
    { id: 'TM', label: 'TM Modes', count: analysis.tmCount },
  ];

  return (
    <section
      id="mode-table"
      aria-label="Sorted waveguide modes and propagation characteristics table"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Complete Mode &amp; Propagation Characteristics Table
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            All {analysis.totalModes} valid TE/TM modes sorted in ascending cutoff order at f ={' '}
            {analysis.input.frequencyGhz} GHz (a = {analysis.input.aMm} mm, b ={' '}
            {analysis.input.bMm} mm).
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filter mode table"
          className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto"
        >
          {filterButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              role="tab"
              aria-selected={filter === btn.id}
              onClick={() => setFilter(btn.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === btn.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {btn.label}{' '}
              <span className="font-mono text-[11px] text-slate-400 ml-0.5 tabular-nums">
                ({btn.count})
              </span>
            </button>
          ))}
        </div>
      </div>

      {filteredModes.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-md">
          No modes match the selected filter at {analysis.input.frequencyGhz} GHz.
        </div>
      ) : (
        <div className="overflow-x-auto max-h-[520px] overflow-y-auto border border-slate-200 rounded-md">
          <table className="w-full text-left border-collapse" data-testid="mode-propagation-table">
            <thead className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200">
              <tr className="text-xs font-medium text-slate-600">
                <th className="py-3 px-3 whitespace-nowrap">Rank</th>
                <th className="py-3 px-3 whitespace-nowrap">Mode</th>
                <th className="py-3 px-3 whitespace-nowrap">(m, n)</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">f_c (GHz)</th>
                <th className="py-3 px-3 whitespace-nowrap">Status</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">β (rad/m)</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">v_p (×10⁸ m/s)</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">v_g (×10⁸ m/s)</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Z_TE (Ω)</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Z_TM (Ω)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredModes.map((mode) => {
                const p = mode.propagation;
                const isSelected = mode.id === selectedModeId;
                const isHighestVp = analysis.extrema.highestPhaseVelocity.some(
                  (e) => e.id === mode.id
                );
                return (
                  <tr
                    key={mode.id}
                    className={`transition-colors ${
                      isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2.5 px-3 font-mono text-xs text-slate-500 tabular-nums">
                      #{mode.rank}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectMode(mode.id)}
                        className="font-mono font-semibold text-slate-900 hover:text-blue-700 cursor-pointer"
                      >
                        {mode.label}
                      </button>
                      {isHighestVp && analysis.propagatingCount > 1 && (
                        <span className="ml-1.5 text-[11px] font-medium text-blue-700">
                          · Max v_p / Min v_g
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-slate-600 tabular-nums">
                      ({mode.m}, {mode.n})
                    </td>
                    <td className="py-2.5 px-3 font-mono text-right tabular-nums text-slate-900">
                      {formatGhz(mode.cutoffFrequencyGhz)}
                    </td>
                    <td className="py-2.5 px-3 text-xs font-medium whitespace-nowrap">
                      {p.status === 'Propagating' ? (
                        <span className="text-emerald-700">● Propagating</span>
                      ) : (
                        <span className="text-amber-700">× Evanescent</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-right tabular-nums text-slate-800">
                      {p.status === 'Propagating'
                        ? formatRadPerM(p.phaseConstantRadPerM)
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-right tabular-nums text-slate-800">
                      {p.status === 'Propagating'
                        ? formatVelocity1e8(p.phaseVelocityMPerS)
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-right tabular-nums text-slate-800">
                      {p.status === 'Propagating'
                        ? formatVelocity1e8(p.groupVelocityMPerS)
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-right tabular-nums text-slate-800">
                      {formatOhms(p.teWaveImpedanceOhms)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-right tabular-nums text-slate-800">
                      {formatOhms(p.tmWaveImpedanceOhms)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

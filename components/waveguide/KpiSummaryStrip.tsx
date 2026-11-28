'use client';

import React from 'react';
import type { WaveguideAnalysisResult } from '@/lib/waveguide/types';
import { formatGhz, formatVelocity1e8 } from './formatters';

interface KpiSummaryStripProps {
  analysis: WaveguideAnalysisResult;
  onSelectMode: (modeId: string) => void;
}

export default function KpiSummaryStrip({
  analysis,
  onSelectMode,
}: KpiSummaryStripProps) {
  const dominantFc =
    analysis.dominantModes.length > 0
      ? analysis.dominantModes[0].cutoffFrequencyGhz
      : null;

  const maxVpModes = analysis.extrema.highestPhaseVelocity;
  const minVgModes = analysis.extrema.lowestGroupVelocity;

  const maxVpValue =
    maxVpModes.length > 0 ? maxVpModes[0].propagation.phaseVelocityMPerS : null;
  const minVgValue =
    minVgModes.length > 0 ? minVgModes[0].propagation.groupVelocityMPerS : null;

  const bw = analysis.singleModeBandwidthGhz;

  return (
    <section
      aria-label="Key propagation summary"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border border-slate-200 rounded-lg bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      data-testid="kpi-summary-strip"
    >
      {/* 1. Dominant Mode */}
      <div className="p-3.5 flex flex-col justify-between gap-1">
        <div className="text-xs font-medium text-slate-500">
          Dominant Mode
        </div>
        <div className="flex flex-wrap items-baseline gap-1.5">
          {analysis.dominantModes.length > 0 ? (
            analysis.dominantModes.map((m, idx) => (
              <React.Fragment key={m.id}>
                <button
                  type="button"
                  onClick={() => onSelectMode(m.id)}
                  className="text-xl font-mono font-semibold text-blue-700 hover:underline text-left cursor-pointer"
                >
                  {m.label}
                </button>
                {idx < analysis.dominantModes.length - 1 && (
                  <span className="text-slate-300 font-mono" aria-hidden="true">/</span>
                )}
              </React.Fragment>
            ))
          ) : (
            <span className="text-xl font-mono font-semibold text-slate-900">—</span>
          )}
        </div>
        <div className="text-[11px] font-mono text-slate-600 tabular-nums">
          f_c = {formatGhz(dominantFc)} GHz
          {bw.upperGhz !== null ? ` · < ${formatGhz(bw.upperGhz)} GHz` : ''}
        </div>
      </div>

      {/* 2. Propagating Mode Count */}
      <div className="p-3.5 flex flex-col justify-between gap-1">
        <div className="text-xs font-medium text-slate-500">
          Propagating at {analysis.input.frequencyGhz} GHz
        </div>
        <div className="flex items-baseline gap-1.5">
          <span
            className="text-xl font-mono font-semibold text-slate-900 tabular-nums"
            data-testid="propagating-count"
          >
            {analysis.propagatingCount}
          </span>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            / {analysis.totalModes} modes
          </span>
        </div>
        <div className="text-[11px] text-slate-600">
          {analysis.propagatingCount === 0 ? (
            <span className="text-amber-700 font-medium">× All modes evanescent</span>
          ) : bw.isSingleModeOperating ? (
            <span className="text-emerald-700 font-medium">● Single-mode regime</span>
          ) : (
            <span className="text-blue-700 font-medium">
              ● Multi-mode ({analysis.evanescentCount} evanescent)
            </span>
          )}
        </div>
      </div>

      {/* 3. Highest Phase Velocity */}
      <div className="p-3.5 flex flex-col justify-between gap-1">
        <div className="text-xs font-medium text-slate-500">
          Highest Phase Velocity (v_p)
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="text-xl font-mono font-semibold text-slate-900 tabular-nums">
            {maxVpValue !== null ? formatVelocity1e8(maxVpValue) : '—'}
          </span>
          {maxVpValue !== null && (
            <span className="text-[11px] font-mono text-slate-500">×10⁸ m/s</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1 text-[11px] font-mono text-slate-600">
          {maxVpModes.length > 0 ? (
            <>
              <span>Mode:</span>
              {maxVpModes.map((m, idx) => (
                <React.Fragment key={m.id}>
                  <button
                    type="button"
                    onClick={() => onSelectMode(m.id)}
                    className="text-blue-700 hover:underline cursor-pointer"
                  >
                    {m.label}
                  </button>
                  {idx < maxVpModes.length - 1 && (
                    <span className="text-slate-300" aria-hidden="true">/</span>
                  )}
                </React.Fragment>
              ))}
            </>
          ) : (
            <span className="text-slate-500">No propagating modes</span>
          )}
        </div>
      </div>

      {/* 4. Lowest Group Velocity */}
      <div className="p-3.5 flex flex-col justify-between gap-1">
        <div className="text-xs font-medium text-slate-500">
          Lowest Group Velocity (v_g)
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="text-xl font-mono font-semibold text-slate-900 tabular-nums">
            {minVgValue !== null ? formatVelocity1e8(minVgValue) : '—'}
          </span>
          {minVgValue !== null && (
            <span className="text-[11px] font-mono text-slate-500">×10⁸ m/s</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1 text-[11px] font-mono text-slate-600">
          {minVgModes.length > 0 ? (
            <>
              <span>Mode:</span>
              {minVgModes.map((m, idx) => (
                <React.Fragment key={m.id}>
                  <button
                    type="button"
                    onClick={() => onSelectMode(m.id)}
                    className="text-blue-700 hover:underline cursor-pointer"
                  >
                    {m.label}
                  </button>
                  {idx < minVgModes.length - 1 && (
                    <span className="text-slate-300" aria-hidden="true">/</span>
                  )}
                </React.Fragment>
              ))}
            </>
          ) : (
            <span className="text-slate-500">No propagating modes</span>
          )}
        </div>
      </div>
    </section>
  );
}

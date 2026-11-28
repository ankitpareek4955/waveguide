'use client';

import React, { useMemo, useState } from 'react';
import { SPEED_OF_LIGHT } from '@/lib/waveguide/physics';
import type { WaveguideAnalysisResult, WaveguideModeRecord } from '@/lib/waveguide/types';

interface DispersionChartProps {
  analysis: WaveguideAnalysisResult;
  selectedModeId: string;
  onSelectMode: (modeId: string) => void;
}

const CURVE_COLORS = [
  '#2563EB', // cobalt
  '#0284C7', // sky
  '#059669', // emerald
  '#D97706', // amber
  '#7C3AED', // violet
  '#DC2626', // crimson
  '#0F766E', // teal
  '#475569', // slate
];

export default function DispersionChart({
  analysis,
  selectedModeId,
  onSelectMode,
}: DispersionChartProps) {
  const [hoverFreq, setHoverFreq] = useState<number | null>(null);

  const displayModes = useMemo(() => {
    const top = analysis.sortedModes.slice(0, 7);
    if (
      selectedModeId &&
      !top.some((m) => m.id === selectedModeId)
    ) {
      const selected = analysis.sortedModes.find((m) => m.id === selectedModeId);
      if (selected) {
        return [...top.slice(0, 6), selected];
      }
    }
    return top;
  }, [analysis.sortedModes, selectedModeId]);

  const { fMax, betaMax, mediumV } = useMemo(() => {
    const eps = analysis.input.epsilonR;
    const v = SPEED_OF_LIGHT / Math.sqrt(eps);
    const maxDisplayFc =
      displayModes.length > 0
        ? Math.max(...displayModes.map((m) => m.cutoffFrequencyGhz))
        : 20;
    const fUpper = Math.max(
      analysis.input.frequencyGhz * 1.45,
      maxDisplayFc * 1.35,
      10
    );
    const kUpper = (2 * Math.PI * fUpper * 1e9) / v;
    return {
      fMax: fUpper,
      betaMax: kUpper * 1.05,
      mediumV: v,
    };
  }, [analysis.input.epsilonR, analysis.input.frequencyGhz, displayModes]);

  // Chart dimensions
  const width = 760;
  const height = 248;
  const pad = { top: 16, right: 20, bottom: 40, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const xScale = (f: number) => pad.left + (f / fMax) * plotW;
  const yScale = (beta: number) => pad.top + plotH - (beta / betaMax) * plotH;

  // Build SVG path for each mode curve beta(f) = (2*pi*f/v) * sqrt(1 - (fc/f)^2)
  const curvePaths = useMemo(() => {
    const steps = 80;
    const toX = (f: number) => pad.left + (f / fMax) * plotW;
    const toY = (beta: number) => pad.top + plotH - (beta / betaMax) * plotH;

    return displayModes.map((mode, idx) => {
      const fc = mode.cutoffFrequencyGhz;
      if (fc >= fMax) {
        return { mode, path: '', color: CURVE_COLORS[idx % CURVE_COLORS.length] };
      }
      const points: string[] = [];
      for (let i = 0; i <= steps; i += 1) {
        // Non-linear sampling denser near fc for smooth vertical onset
        const t = i / steps;
        const f = fc + (fMax - fc) * (t * t);
        const k = (2 * Math.PI * f * 1e9) / mediumV;
        const ratio = fc / f;
        const beta = ratio >= 1 ? 0 : k * Math.sqrt(1 - ratio * ratio);
        const x = toX(f);
        const y = toY(beta);
        points.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
      }
      return {
        mode,
        path: points.join(' '),
        color: CURVE_COLORS[idx % CURVE_COLORS.length],
      };
    });
  }, [displayModes, fMax, mediumV, betaMax, pad.left, pad.top, plotW, plotH]);

  // Light line (TEM / free-space k = 2*pi*f/v)
  const lightLinePath = useMemo(() => {
    const x0 = pad.left;
    const y0 = pad.top + plotH;
    const kEnd = (2 * Math.PI * fMax * 1e9) / mediumV;
    const x1 = pad.left + plotW;
    const y1 = pad.top + plotH - (kEnd / betaMax) * plotH;
    return `M${x0.toFixed(1)},${y0.toFixed(1)} L${x1.toFixed(1)},${y1.toFixed(1)}`;
  }, [fMax, mediumV, betaMax, pad.left, pad.top, plotW, plotH]);

  const xTicks = useMemo(() => {
    const count = 6;
    return Array.from({ length: count + 1 }, (_, i) => (fMax * i) / count);
  }, [fMax]);

  const yTicks = useMemo(() => {
    const count = 5;
    return Array.from({ length: count + 1 }, (_, i) => (betaMax * i) / count);
  }, [betaMax]);

  const opFreqX = xScale(Math.min(analysis.input.frequencyGhz, fMax));

  // Crosshair inspection values
  const inspectedFreq = hoverFreq ?? analysis.input.frequencyGhz;
  const inspectedMode: WaveguideModeRecord | undefined =
    displayModes.find((m) => m.id === selectedModeId) ?? displayModes[0];

  const inspectedBeta = useMemo(() => {
    if (!inspectedMode) return null;
    if (inspectedFreq <= inspectedMode.cutoffFrequencyGhz) return null;
    const k = (2 * Math.PI * inspectedFreq * 1e9) / mediumV;
    const r = inspectedMode.cutoffFrequencyGhz / inspectedFreq;
    return k * Math.sqrt(1 - r * r);
  }, [inspectedMode, inspectedFreq, mediumV]);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const svgX = ((e.clientX - rect.left) / rect.width) * width;
    if (svgX < pad.left || svgX > width - pad.right) {
      setHoverFreq(null);
      return;
    }
    const f = ((svgX - pad.left) / plotW) * fMax;
    setHoverFreq(Math.max(0, Math.min(fMax, f)));
  };

  return (
    <div className="space-y-3" data-testid="dispersion-chart">
      {/* Compact Readout Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600">
          <span>
            Cursor <span className="font-mono font-semibold text-slate-900 tabular-nums">{inspectedFreq.toFixed(2)} GHz</span>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          {inspectedMode && (
            <span>
              Selected <span className="font-mono font-semibold text-blue-700">{inspectedMode.label}</span>
              {' '}
              ({inspectedBeta !== null ? (
                <span className="font-mono tabular-nums text-slate-900">
                  β = {inspectedBeta.toFixed(2)} rad/m
                </span>
              ) : (
                <span className="text-amber-700 font-medium">Evanescent</span>
              )})
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-slate-500">
          <span>Dashed line: Unbounded medium k(f)</span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>Vertical bar: Operating f = {analysis.input.frequencyGhz} GHz</span>
        </div>
      </div>

      {/* SVG Plot */}
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[560px] select-none cursor-crosshair"
          role="img"
          aria-label="Phase constant beta versus operating frequency dispersion diagram for top waveguide modes"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverFreq(null)}
        >
          {/* Plot background */}
          <rect
            x={pad.left}
            y={pad.top}
            width={plotW}
            height={plotH}
            fill="#F8FAFC"
            stroke="#E2E8F0"
            strokeWidth={1}
          />

          {/* Horizontal Grid & Y Ticks */}
          {yTicks.map((tick, i) => {
            const y = yScale(tick);
            return (
              <g key={`y-${i}`}>
                <line
                  x1={pad.left}
                  x2={width - pad.right}
                  y1={y}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={pad.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 font-mono text-[10px]"
                >
                  {Math.round(tick)}
                </text>
              </g>
            );
          })}

          {/* Vertical Grid & X Ticks */}
          {xTicks.map((tick, i) => {
            const x = xScale(tick);
            return (
              <g key={`x-${i}`}>
                <line
                  x1={x}
                  x2={x}
                  y1={pad.top}
                  y2={height - pad.bottom}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={height - pad.bottom + 16}
                  textAnchor="middle"
                  className="fill-slate-500 font-mono text-[10px]"
                >
                  {tick.toFixed(1)}
                </text>
              </g>
            );
          })}

          {/* Axis Labels */}
          <text
            x={pad.left + plotW / 2}
            y={height - 6}
            textAnchor="middle"
            className="fill-slate-700 text-[11px] font-medium"
          >
            Frequency f (GHz)
          </text>
          <text
            x={16}
            y={pad.top + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 16 ${pad.top + plotH / 2})`}
            className="fill-slate-700 text-[11px] font-medium"
          >
            Phase Constant β (rad/m)
          </text>

          {/* TEM Light Line */}
          <path
            d={lightLinePath}
            fill="none"
            stroke="#94A3B8"
            strokeWidth={1.25}
            strokeDasharray="5 4"
          />

          {/* Dispersion Curves */}
          {curvePaths.map(({ mode, path, color }) => {
            if (!path) return null;
            const isSelected = mode.id === selectedModeId;
            return (
              <g key={mode.id}>
                <path
                  d={path}
                  fill="none"
                  stroke={color}
                  strokeWidth={isSelected ? 2.75 : 1.65}
                  strokeOpacity={isSelected ? 1 : 0.75}
                />
                {/* Cutoff intercept dot on f axis */}
                <circle
                  cx={xScale(mode.cutoffFrequencyGhz)}
                  cy={yScale(0)}
                  r={isSelected ? 4 : 2.5}
                  fill={color}
                />
              </g>
            );
          })}

          {/* Operating Frequency Vertical Line */}
          <line
            x1={opFreqX}
            x2={opFreqX}
            y1={pad.top}
            y2={height - pad.bottom}
            stroke="#0F172A"
            strokeWidth={1.5}
            strokeDasharray="3 3"
          />
          <rect
            x={Math.min(Math.max(opFreqX - 38, pad.left), width - pad.right - 76)}
            y={pad.top + 4}
            width={76}
            height={18}
            rx={3}
            fill="#0F172A"
          />
          <text
            x={Math.min(Math.max(opFreqX, pad.left + 38), width - pad.right - 38)}
            y={pad.top + 16}
            textAnchor="middle"
            className="fill-white font-mono text-[10px]"
          >
            f = {analysis.input.frequencyGhz.toFixed(1)}G
          </text>

          {/* Operating Frequency Intersections for Propagating Curves */}
          {curvePaths.map(({ mode, color }) => {
            if (mode.propagation.phaseConstantRadPerM === null) return null;
            const cx = opFreqX;
            const cy = yScale(mode.propagation.phaseConstantRadPerM);
            return (
              <circle
                key={`op-${mode.id}`}
                cx={cx}
                cy={cy}
                r={mode.id === selectedModeId ? 5 : 3.5}
                fill="#FFFFFF"
                stroke={color}
                strokeWidth={2}
              />
            );
          })}

          {/* Hover Crosshair */}
          {hoverFreq !== null && (
            <line
              x1={xScale(hoverFreq)}
              x2={xScale(hoverFreq)}
              y1={pad.top}
              y2={height - pad.bottom}
              stroke="#2563EB"
              strokeWidth={1}
              strokeOpacity={0.5}
            />
          )}
        </svg>
      </div>

      {/* Interactive Mode Legend Selector */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {curvePaths.map(({ mode, color }) => {
          const isSelected = mode.id === selectedModeId;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => onSelectMode(mode.id)}
              className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                isSelected
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <span
                className="w-2.5 h-0.5 rounded-full shrink-0"
                style={{ backgroundColor: isSelected ? '#93C5FD' : color }}
                aria-hidden="true"
              />
              <span>{mode.label}</span>
              <span
                className={isSelected ? 'text-slate-300' : 'text-slate-400'}
              >
                {mode.cutoffFrequencyGhz.toFixed(2)}G
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

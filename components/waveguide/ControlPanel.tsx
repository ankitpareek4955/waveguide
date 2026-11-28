'use client';

import React from 'react';
import { RotateCcw, Play, AlertCircle } from 'lucide-react';
import { WAVEGUIDE_PRESETS } from '@/lib/waveguide/physics';
import type { WaveguideInput } from '@/lib/waveguide/types';

export interface FormValues {
  aMm: string;
  bMm: string;
  frequencyGhz: string;
  mMax: string;
  nMax: string;
  epsilonR: string;
  degeneracyToleranceGhz: string;
}

interface ControlPanelProps {
  values: FormValues;
  activePresetId: string;
  isSubmitting: boolean;
  validationError: string | null;
  onFieldChange: (field: keyof FormValues, value: string) => void;
  onSelectPreset: (presetId: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onReset: () => void;
  currentInput: Required<WaveguideInput>;
}

export default function ControlPanel({
  values,
  activePresetId,
  isSubmitting,
  validationError,
  onFieldChange,
  onSelectPreset,
  onSubmit,
  onReset,
}: ControlPanelProps) {
  const numericA = Number(values.aMm);
  const numericB = Number(values.bMm);
  const numericF = Number(values.frequencyGhz);

  return (
    <aside
      aria-label="Waveguide geometry and operating parameters"
      className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between gap-3.5 h-full"
    >
      <form onSubmit={onSubmit} className="space-y-3" noValidate>
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Waveguide Parameters
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Dimensions, frequency, and mode index limits.
          </p>
        </div>

        {/* Standard EIA Presets */}
        <div className="space-y-1">
          <label
            htmlFor="wg-preset"
            className="block text-xs font-medium text-slate-700"
          >
            Standard Preset
          </label>
          <select
            id="wg-preset"
            value={activePresetId}
            onChange={(e) => onSelectPreset(e.target.value)}
            className="w-full h-9 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition-colors"
          >
            {WAVEGUIDE_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name} · {preset.band}
              </option>
            ))}
            <option value="custom">Custom Geometry</option>
          </select>
        </div>

        {/* Broad Dimension a */}
        <div className="space-y-1">
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="input-a"
              className="text-xs font-medium text-slate-700"
            >
              Broad Dimension <span className="font-mono italic ml-0.5">a</span>
            </label>
            <span className="text-[11px] font-mono text-slate-500">mm</span>
          </div>
          <input
            id="input-a"
            name="aMm"
            type="number"
            step="0.01"
            min="0.1"
            max="10000"
            value={values.aMm}
            onChange={(e) => onFieldChange('aMm', e.target.value)}
            className="w-full h-9 px-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
          />
          <input
            type="range"
            aria-label="Broad dimension a slider in millimeters"
            min="2"
            max="50"
            step="0.1"
            value={Number.isFinite(numericA) ? Math.min(50, Math.max(2, numericA)) : 22.86}
            onChange={(e) => onFieldChange('aMm', e.target.value)}
            className="w-full accent-blue-600 cursor-pointer h-1.5"
          />
        </div>

        {/* Narrow Dimension b */}
        <div className="space-y-1">
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="input-b"
              className="text-xs font-medium text-slate-700"
            >
              Narrow Dimension <span className="font-mono italic ml-0.5">b</span>
            </label>
            <span className="text-[11px] font-mono text-slate-500">mm</span>
          </div>
          <input
            id="input-b"
            name="bMm"
            type="number"
            step="0.01"
            min="0.1"
            max="10000"
            value={values.bMm}
            onChange={(e) => onFieldChange('bMm', e.target.value)}
            className="w-full h-9 px-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
          />
          <input
            type="range"
            aria-label="Narrow dimension b slider in millimeters"
            min="1"
            max="40"
            step="0.1"
            value={Number.isFinite(numericB) ? Math.min(40, Math.max(1, numericB)) : 10.16}
            onChange={(e) => onFieldChange('bMm', e.target.value)}
            className="w-full accent-blue-600 cursor-pointer h-1.5"
          />
        </div>

        {/* Operating Frequency f */}
        <div className="space-y-1">
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="input-f"
              className="text-xs font-medium text-slate-700"
            >
              Operating Frequency <span className="font-mono italic ml-0.5">f</span>
            </label>
            <span className="text-[11px] font-mono text-slate-500">GHz</span>
          </div>
          <input
            id="input-f"
            name="frequencyGhz"
            type="number"
            step="0.1"
            min="0.1"
            max="10000"
            value={values.frequencyGhz}
            onChange={(e) => onFieldChange('frequencyGhz', e.target.value)}
            className="w-full h-9 px-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
          />
          <input
            type="range"
            aria-label="Operating frequency f slider in gigahertz"
            min="1"
            max="50"
            step="0.25"
            value={Number.isFinite(numericF) ? Math.min(50, Math.max(1, numericF)) : 10}
            onChange={(e) => onFieldChange('frequencyGhz', e.target.value)}
            className="w-full accent-blue-600 cursor-pointer h-1.5"
          />
        </div>

        {/* Mode Index Limits m_max and n_max */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label
              htmlFor="input-mmax"
              className="block text-xs font-medium text-slate-700"
            >
              Max Index <span className="font-mono ml-1">m<sub>max</sub></span>
            </label>
            <input
              id="input-mmax"
              name="mMax"
              type="number"
              step="1"
              min="0"
              max="25"
              value={values.mMax}
              onChange={(e) => onFieldChange('mMax', e.target.value)}
              className="w-full h-9 px-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor="input-nmax"
              className="block text-xs font-medium text-slate-700"
            >
              Max Index <span className="font-mono ml-1">n<sub>max</sub></span>
            </label>
            <input
              id="input-nmax"
              name="nMax"
              type="number"
              step="1"
              min="0"
              max="25"
              value={values.nMax}
              onChange={(e) => onFieldChange('nMax', e.target.value)}
              className="w-full h-9 px-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
            />
          </div>
        </div>

        {/* Dielectric & Degeneracy Tolerance */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label
              htmlFor="input-eps"
              className="block text-xs font-medium text-slate-700"
            >
              Dielectric <span className="font-mono ml-1">ε<sub>r</sub></span>
            </label>
            <input
              id="input-eps"
              name="epsilonR"
              type="number"
              step="0.05"
              min="1"
              max="100"
              value={values.epsilonR}
              onChange={(e) => onFieldChange('epsilonR', e.target.value)}
              className="w-full h-9 px-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor="input-tol"
              className="block text-xs font-medium text-slate-700"
            >
              Degeneracy <span className="font-mono ml-0.5">Δf<sub>c</sub></span>
            </label>
            <input
              id="input-tol"
              name="degeneracyToleranceGhz"
              type="number"
              step="0.01"
              min="0"
              max="10"
              value={values.degeneracyToleranceGhz}
              onChange={(e) =>
                onFieldChange('degeneracyToleranceGhz', e.target.value)
              }
              className="w-full h-9 px-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
            />
          </div>
        </div>

        {/* Validation Error */}
        {validationError && (
          <div
            role="alert"
            className="flex items-start gap-2 p-2.5 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-xs leading-relaxed"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center gap-2 pt-1">
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex-1 h-9 px-3.5 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            {isSubmitting ? 'Analyzing...' : 'Analyze Waveguide'}
          </button>
          <button
            type="button"
            onClick={onReset}
            aria-label="Reset parameters to WR-90 defaults"
            className="h-9 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </form>

      {/* Formula Reference Footer */}
      <div className="pt-2.5 border-t border-slate-100 text-[11px] font-mono text-slate-500 leading-relaxed">
        f_c = (c / 2√εr) · √((m/a)² + (n/b)²)
      </div>
    </aside>
  );
}

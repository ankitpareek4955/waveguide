'use client';

import React, { useState, useEffect } from 'react';
import { Search, AlertCircle } from 'lucide-react';
import type {
  SearchQueryType,
  SearchResponsePayload,
  WaveguideInput,
} from '@/lib/waveguide/types';
import {
  formatGhz,
  formatOhms,
  formatRadPerM,
  formatVelocity1e8,
} from './formatters';

interface SearchFilterWorkbenchProps {
  currentInput: Required<WaveguideInput>;
  onSelectMode: (modeId: string) => void;
}

export default function SearchFilterWorkbench({
  currentInput,
  onSelectMode,
}: SearchFilterWorkbenchProps) {
  const [queryType, setQueryType] = useState<SearchQueryType>('exact');
  const [modeQuery, setModeQuery] = useState<string>('TE10');
  const [customFrequencyLimit, setCustomFrequencyLimit] = useState<string | null>(
    null
  );
  const [minCutoff, setMinCutoff] = useState<string>('10');
  const [maxCutoff, setMaxCutoff] = useState<string>('20');

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SearchResponsePayload | null>(null);

  const frequencyLimit =
    customFrequencyLimit ?? String(currentInput.frequencyGhz);

  const {
    aMm,
    bMm,
    frequencyGhz,
    mMax,
    nMax,
    epsilonR,
    degeneracyToleranceGhz,
  } = currentInput;

  // Run initial exact lookup when waveguide input changes so panel stays synced
  useEffect(() => {
    let active = true;
    async function runInitial() {
      try {
        const res = await fetch('/api/waveguide/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            input: {
              aMm,
              bMm,
              frequencyGhz,
              mMax,
              nMax,
              epsilonR,
              degeneracyToleranceGhz,
            },
            queryType: 'exact',
            modeQuery: 'TE10',
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as SearchResponsePayload;
        if (active) {
          setResult(data);
        }
      } catch {
        // Ignore transient abort
      }
    }
    void runInitial();
    return () => {
      active = false;
    };
  }, [aMm, bMm, frequencyGhz, mMax, nMax, epsilonR, degeneracyToleranceGhz]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const payload: Record<string, unknown> = {
        input: currentInput,
        queryType,
      };

      if (queryType === 'exact') {
        if (!modeQuery.trim()) {
          setError('Enter a mode name such as TE10, TE20, or TM11.');
          setIsLoading(false);
          return;
        }
        payload.modeQuery = modeQuery.trim();
      } else if (queryType === 'below') {
        const limitNum = Number(frequencyLimit);
        if (!Number.isFinite(limitNum) || limitNum <= 0) {
          setError('Specify a positive frequency threshold in GHz.');
          setIsLoading(false);
          return;
        }
        payload.frequencyLimitGhz = limitNum;
      } else {
        const minNum = Number(minCutoff);
        const maxNum = Number(maxCutoff);
        if (
          !Number.isFinite(minNum) ||
          !Number.isFinite(maxNum) ||
          minNum < 0 ||
          maxNum < 0
        ) {
          setError('Enter valid non-negative lower and upper cutoff bounds in GHz.');
          setIsLoading(false);
          return;
        }
        payload.minCutoffGhz = minNum;
        payload.maxCutoffGhz = maxNum;
      }

      const response = await fetch('/api/waveguide/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Search query failed.');
        setResult(null);
      } else {
        setResult(data as SearchResponsePayload);
      }
    } catch {
      setError('Unable to reach server search endpoint.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section
      id="search"
      aria-label="Mode searching and filtering workbench"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-5"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Mode Search &amp; Cutoff Filter
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Query generated modes via server-side Hash Table lookup O(1) or Binary Search O(log N + K).
          </p>
        </div>

        {/* Segmented Control for Task D Query Types */}
        <div
          role="tablist"
          aria-label="Search query mode"
          className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start md:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={queryType === 'exact'}
            onClick={() => {
              setQueryType('exact');
              setError(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              queryType === 'exact'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Exact Mode
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={queryType === 'below'}
            onClick={() => {
              setQueryType('below');
              setError(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              queryType === 'below'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Cutoff Below f
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={queryType === 'range'}
            onClick={() => {
              setQueryType('range');
              setError(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              queryType === 'range'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Cutoff Range
          </button>
        </div>
      </div>

      {/* Query Form */}
      <form
        onSubmit={handleSearch}
        className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
        noValidate
      >
        {queryType === 'exact' && (
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="search-exact-mode"
              className="block text-xs font-medium text-slate-700"
            >
              Mode Designation (e.g. TE10, TE20, TM11)
            </label>
            <input
              id="search-exact-mode"
              type="text"
              placeholder="TE10 or TM11"
              value={modeQuery}
              onChange={(e) => setModeQuery(e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
            />
          </div>
        )}

        {queryType === 'below' && (
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="search-below-freq"
              className="block text-xs font-medium text-slate-700"
            >
              Find all modes with cutoff frequency f_c &lt; Threshold (GHz)
            </label>
            <input
              id="search-below-freq"
              type="number"
              step="0.1"
              min="0.1"
              value={frequencyLimit}
              onChange={(e) => setCustomFrequencyLimit(e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
            />
          </div>
        )}

        {queryType === 'range' && (
          <div className="flex-1 grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="search-range-min"
                className="block text-xs font-medium text-slate-700"
              >
                Min Cutoff f_min (GHz)
              </label>
              <input
                id="search-range-min"
                type="number"
                step="0.1"
                min="0"
                value={minCutoff}
                onChange={(e) => setMinCutoff(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="search-range-max"
                className="block text-xs font-medium text-slate-700"
              >
                Max Cutoff f_max (GHz)
              </label>
              <input
                id="search-range-max"
                type="number"
                step="0.1"
                min="0"
                value={maxCutoff}
                onChange={(e) => setMaxCutoff(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading}
          className="h-10 px-5 inline-flex items-center justify-center gap-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Search className="w-3.5 h-3.5" />
          {isLoading ? 'Searching...' : 'Run Search'}
        </button>
      </form>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-xs"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Trace & Results */}
      {result && (
        <div className="space-y-3" data-testid="search-results-panel">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs">
            <div className="text-slate-700">{result.trace.summary}</div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-slate-600">
              <span>{result.trace.algorithm}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>Time: {result.trace.timeComplexity}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="tabular-nums">
                Comparisons: {result.trace.comparisons}
              </span>
            </div>
          </div>

          {result.matches.length === 0 ? (
            <div className="py-6 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-md">
              No matching modes found for this query within current index bounds (m ≤ {currentInput.mMax}, n ≤ {currentInput.nMax}).
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-md">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                    <th className="py-2.5 px-3">Rank</th>
                    <th className="py-2.5 px-3">Mode</th>
                    <th className="py-2.5 px-3 text-right">f_c (GHz)</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">β (rad/m)</th>
                    <th className="py-2.5 px-3 text-right">v_p (×10⁸ m/s)</th>
                    <th className="py-2.5 px-3 text-right">v_g (×10⁸ m/s)</th>
                    <th className="py-2.5 px-3 text-right">Z_TE / Z_TM (Ω)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {result.matches.map((mode) => {
                    const p = mode.propagation;
                    const zVal =
                      mode.type === 'TE'
                        ? p.teWaveImpedanceOhms
                        : p.tmWaveImpedanceOhms;
                    return (
                      <tr key={mode.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono text-xs text-slate-500 tabular-nums">
                          #{mode.rank}
                        </td>
                        <td className="py-2 px-3">
                          <button
                            type="button"
                            onClick={() => onSelectMode(mode.id)}
                            className="font-mono font-semibold text-blue-700 hover:underline cursor-pointer"
                          >
                            {mode.label}
                          </button>
                        </td>
                        <td className="py-2 px-3 font-mono text-right tabular-nums text-slate-900">
                          {formatGhz(mode.cutoffFrequencyGhz)}
                        </td>
                        <td className="py-2 px-3 text-xs font-medium whitespace-nowrap">
                          {p.status === 'Propagating' ? (
                            <span className="text-emerald-700">● Propagating</span>
                          ) : (
                            <span className="text-amber-700">× Evanescent</span>
                          )}
                        </td>
                        <td className="py-2 px-3 font-mono text-xs text-right tabular-nums text-slate-700">
                          {formatRadPerM(p.phaseConstantRadPerM)}
                        </td>
                        <td className="py-2 px-3 font-mono text-xs text-right tabular-nums text-slate-700">
                          {formatVelocity1e8(p.phaseVelocityMPerS)}
                        </td>
                        <td className="py-2 px-3 font-mono text-xs text-right tabular-nums text-slate-700">
                          {formatVelocity1e8(p.groupVelocityMPerS)}
                        </td>
                        <td className="py-2 px-3 font-mono text-xs text-right tabular-nums text-slate-700">
                          {zVal !== null
                            ? `${formatOhms(zVal)} (${mode.type})`
                            : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

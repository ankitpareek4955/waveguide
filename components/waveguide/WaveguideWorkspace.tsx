'use client';

import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { motion } from 'motion/react';
import { WAVEGUIDE_PRESETS } from '@/lib/waveguide/physics';
import type { WaveguideAnalysisResult } from '@/lib/waveguide/types';
import ControlPanel, { type FormValues } from './ControlPanel';
import DispersionChart from './DispersionChart';
import FieldCrossSectionCanvas from './FieldCrossSectionCanvas';
import KpiSummaryStrip from './KpiSummaryStrip';
import RankingAndDegeneracy from './RankingAndDegeneracy';
import SearchFilterWorkbench from './SearchFilterWorkbench';
import ModePropagationTable from './ModePropagationTable';
import AlgorithmComplexityPanel from './AlgorithmComplexityPanel';

interface WaveguideWorkspaceProps {
  initialAnalysis: WaveguideAnalysisResult;
}

const DEFAULT_FORM_VALUES: FormValues = {
  aMm: '22.86',
  bMm: '10.16',
  frequencyGhz: '10',
  mMax: '4',
  nMax: '4',
  epsilonR: '1',
  degeneracyToleranceGhz: '0.1',
};

export default function WaveguideWorkspace({
  initialAnalysis,
}: WaveguideWorkspaceProps) {
  const [analysis, setAnalysis] =
    useState<WaveguideAnalysisResult>(initialAnalysis);
  const [formValues, setFormValues] = useState<FormValues>(DEFAULT_FORM_VALUES);
  const [activePresetId, setActivePresetId] = useState<string>('wr90');
  const [selectedModeId, setSelectedModeId] = useState<string>(
    initialAnalysis.dominantModes[0]?.id ?? 'TE10'
  );
  const [activeVizTab, setActiveVizTab] = useState<'dispersion' | 'field'>(
    'dispersion'
  );
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const selectedMode =
    analysis.sortedModes.find((m) => m.id === selectedModeId) ??
    analysis.sortedModes[0];

  const runAnalysis = async (nextValues: FormValues) => {
    setValidationError(null);

    const aMm = Number(nextValues.aMm);
    const bMm = Number(nextValues.bMm);
    const frequencyGhz = Number(nextValues.frequencyGhz);
    const mMax = Number(nextValues.mMax);
    const nMax = Number(nextValues.nMax);
    const epsilonR = Number(nextValues.epsilonR);
    const degeneracyToleranceGhz = Number(nextValues.degeneracyToleranceGhz);

    // Client-side pre-check so invalid empty/non-numeric strings never silently fallback
    if (
      nextValues.aMm.trim() === '' ||
      !Number.isFinite(aMm) ||
      aMm <= 0
    ) {
      setValidationError('Broad dimension a must be a positive number (mm).');
      return;
    }
    if (
      nextValues.bMm.trim() === '' ||
      !Number.isFinite(bMm) ||
      bMm <= 0
    ) {
      setValidationError('Narrow dimension b must be a positive number (mm).');
      return;
    }
    if (
      nextValues.frequencyGhz.trim() === '' ||
      !Number.isFinite(frequencyGhz) ||
      frequencyGhz <= 0
    ) {
      setValidationError('Operating frequency f must be a positive number (GHz).');
      return;
    }
    if (!Number.isInteger(mMax) || mMax < 0 || !Number.isInteger(nMax) || nMax < 0) {
      setValidationError('Maximum mode indices m_max and n_max must be non-negative integers.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/waveguide/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          aMm,
          bMm,
          frequencyGhz,
          mMax,
          nMax,
          epsilonR,
          degeneracyToleranceGhz,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setValidationError(data.error || 'Invalid waveguide parameters.');
      } else {
        const nextResult = data as WaveguideAnalysisResult;
        setAnalysis(nextResult);
        if (!nextResult.sortedModes.some((m) => m.id === selectedModeId)) {
          setSelectedModeId(nextResult.dominantModes[0]?.id ?? nextResult.sortedModes[0]?.id ?? 'TE10');
        }
      }
    } catch {
      setValidationError('Unable to reach server analysis endpoint.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFieldChange = (field: keyof FormValues, value: string) => {
    setFormValues((prev) => ({ ...prev, [field]: value }));
    if (field === 'aMm' || field === 'bMm') {
      setActivePresetId('custom');
    }
    if (validationError) {
      setValidationError(null);
    }
  };

  const handleSelectPreset = (presetId: string) => {
    setActivePresetId(presetId);
    const preset = WAVEGUIDE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const nextValues: FormValues = {
      ...formValues,
      aMm: String(preset.aMm),
      bMm: String(preset.bMm),
      frequencyGhz: String(preset.recommendedFreqGhz),
    };
    setFormValues(nextValues);
    void runAnalysis(nextValues);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runAnalysis(formValues);
  };

  const handleReset = () => {
    setActivePresetId('wr90');
    setFormValues(DEFAULT_FORM_VALUES);
    setValidationError(null);
    void runAnalysis(DEFAULT_FORM_VALUES);
  };

  const handleSelectMode = (modeId: string) => {
    setSelectedModeId(modeId);
  };

  const handleExportCsv = async () => {
    setIsExporting(true);
    try {
      const response = await fetch('/api/waveguide/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(analysis.input),
      });
      if (!response.ok) return;
      const csvText = await response.text();
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `waveguide_${analysis.input.aMm}x${analysis.input.bMm}mm_${analysis.input.frequencyGhz}GHz.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* Top Bar Contract: Strictly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element brand wordmark */}
          <a
            href="#analyzer"
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            WaveguideLab
          </a>

          {/* Zone 2: 4 clean single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#analyzer"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Analyzer
            </a>
            <a
              href="#search"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Search &amp; Filter
            </a>
            <a
              href="#mode-table"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Mode Table
            </a>
            <a
              href="#algorithms"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Algorithms
            </a>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={isExporting}
              className="h-9 px-4 inline-flex items-center gap-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {isExporting ? 'Exporting...' : 'Export CSV'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="analyzer"
        className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-4 lg:py-5 space-y-5"
      >
        {/* Clean Editorial Header */}
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-2"
        >
          <div className="space-y-0.5">
            <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900 [text-wrap:balance]">
              Rectangular Waveguide Propagation Analyzer
            </h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span>IIIT Kota</span>
              <span aria-hidden="true">·</span>
              <span>B.Tech. ECE Semester V</span>
              <span aria-hidden="true">·</span>
              <span>ECT 307 Microwave Engineering</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-slate-600 tabular-nums">
            <span>
              a × b = {analysis.input.aMm} × {analysis.input.bMm} mm
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>f = {analysis.input.frequencyGhz} GHz</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>
              m ≤ {analysis.input.mMax}, n ≤ {analysis.input.nMax}
            </span>
          </div>
        </motion.div>

        {/* Primary Asymmetric Split Console */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left Control Column */}
          <div className="lg:col-span-4 xl:col-span-3 flex flex-col">
            <ControlPanel
              values={formValues}
              activePresetId={activePresetId}
              isSubmitting={isSubmitting}
              validationError={validationError}
              onFieldChange={handleFieldChange}
              onSelectPreset={handleSelectPreset}
              onSubmit={handleSubmit}
              onReset={handleReset}
              currentInput={analysis.input}
            />
          </div>

          {/* Right Main Stage: Focal Visualization + KPI Summary Strip */}
          <div className="lg:col-span-8 xl:col-span-9 flex flex-col gap-4">
            {/* Dual Visualization Lab */}
            <section
              aria-label="Interactive dispersion and cross-section field visualizer"
              className="bg-white border border-slate-200 rounded-lg p-4 flex-1 flex flex-col justify-between gap-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    {activeVizTab === 'dispersion'
                      ? 'Phase Constant Dispersion Curves β(f)'
                      : `Cross-Section Field Distribution — ${selectedMode?.label ?? 'TE10'}`}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {activeVizTab === 'dispersion'
                      ? 'Interactive frequency sweep showing cutoff onset and propagating intersections.'
                      : 'Normalized transverse electric field vectors and longitudinal field contour inside conducting walls.'}
                  </p>
                </div>

                {/* Segmented Tab Switcher */}
                <div
                  role="tablist"
                  aria-label="Visualization view"
                  className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeVizTab === 'dispersion'}
                    onClick={() => setActiveVizTab('dispersion')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeVizTab === 'dispersion'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Dispersion Diagram
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeVizTab === 'field'}
                    onClick={() => setActiveVizTab('field')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeVizTab === 'field'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Cross-Section Field Map
                  </button>
                </div>
              </div>

              <div className="flex-1 flex flex-col justify-center">
                {activeVizTab === 'dispersion' ? (
                  <DispersionChart
                    analysis={analysis}
                    selectedModeId={selectedMode?.id ?? ''}
                    onSelectMode={handleSelectMode}
                  />
                ) : selectedMode ? (
                  <FieldCrossSectionCanvas
                    mode={selectedMode}
                    aMm={analysis.input.aMm}
                    bMm={analysis.input.bMm}
                    operatingFreqGhz={analysis.input.frequencyGhz}
                  />
                ) : null}
              </div>
            </section>

            {/* Full-Width 4-Column Key Propagation Summary Strip */}
            <KpiSummaryStrip
              analysis={analysis}
              onSelectMode={(modeId) => {
                setSelectedModeId(modeId);
                setActiveVizTab('field');
              }}
            />
          </div>
        </div>

        {/* Task B: First Five Modes & Degenerate Cutoff Groups */}
        <RankingAndDegeneracy
          analysis={analysis}
          selectedModeId={selectedMode?.id ?? ''}
          onSelectMode={(modeId) => {
            setSelectedModeId(modeId);
            setActiveVizTab('field');
          }}
        />

        {/* Task D: Mode Search & Cutoff Filtering Workbench */}
        <SearchFilterWorkbench
          currentInput={analysis.input}
          onSelectMode={(modeId) => {
            setSelectedModeId(modeId);
            setActiveVizTab('field');
          }}
        />

        {/* Tasks C & E: Complete Sorted Mode & Propagation Characteristics Table */}
        <ModePropagationTable
          analysis={analysis}
          selectedModeId={selectedMode?.id ?? ''}
          onSelectMode={(modeId) => {
            setSelectedModeId(modeId);
            setActiveVizTab('field');
          }}
        />

        {/* Task B: Data Structures & Merge Sort Time Complexity */}
        <AlgorithmComplexityPanel analysis={analysis} />
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            WaveguideLab · ECT 307 Microwave Engineering Assignment · IIIT Kota
          </span>
          <span className="font-mono tabular-nums">
            c = 2.99792458 × 10⁸ m/s · η₀ = 376.73 Ω
          </span>
        </div>
      </footer>
    </div>
  );
}

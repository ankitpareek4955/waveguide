'use client';

import React, { useEffect, useRef } from 'react';
import { evaluateTransverseField } from '@/lib/waveguide/physics';
import type { WaveguideModeRecord } from '@/lib/waveguide/types';
import {
  formatGhz,
  formatMm,
  formatOhms,
  formatRadPerM,
  formatVelocity1e8,
} from './formatters';

interface FieldCrossSectionCanvasProps {
  mode: WaveguideModeRecord;
  aMm: number;
  bMm: number;
  operatingFreqGhz: number;
}

export default function FieldCrossSectionCanvas({
  mode,
  aMm,
  bMm,
  operatingFreqGhz,
}: FieldCrossSectionCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = 540;
    const cssH = 290;
    canvas.width = cssW * dpr;
    canvas.height = cssH * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Clear stage
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, cssW, cssH);

    // Fit waveguide cross-section a x b inside viewport with margins for dimension callouts
    const maxDrawW = cssW - 110;
    const maxDrawH = cssH - 84;
    const aspect = aMm / bMm;
    let rectW = maxDrawW;
    let rectH = rectW / aspect;
    if (rectH > maxDrawH) {
      rectH = maxDrawH;
      rectW = rectH * aspect;
    }
    // Prevent extreme sliver collapse
    rectW = Math.max(rectW, 70);
    rectH = Math.max(rectH, 54);

    const originX = (cssW - rectW) / 2;
    const originY = (cssH - rectH) / 2 - 4;

    // 1. Render longitudinal scalar field heatmap (Hz for TE, Ez for TM)
    const cols = 72;
    const rows = 44;
    const cellW = rectW / cols;
    const cellH = rectH / rows;

    for (let r = 0; r < rows; r += 1) {
      const v = 1 - (r + 0.5) / rows; // y=0 at bottom, y=b at top
      for (let c = 0; c < cols; c += 1) {
        const u = (c + 0.5) / cols;
        const { scalar, magnitude } = evaluateTransverseField(
          mode.type,
          mode.m,
          mode.n,
          aMm,
          bMm,
          u,
          v
        );

        // Clean scientific blue-white-amber diverging palette for scalar field
        if (scalar >= 0) {
          const intensity = Math.min(1, Math.abs(scalar));
          const red = Math.round(248 - intensity * 195);
          const green = Math.round(250 - intensity * 135);
          const blue = Math.round(252 - intensity * 18);
          ctx.fillStyle = `rgb(${red}, ${green}, ${blue})`;
        } else {
          const intensity = Math.min(1, Math.abs(scalar));
          const red = Math.round(252 - intensity * 22);
          const green = Math.round(248 - intensity * 115);
          const blue = Math.round(242 - intensity * 198);
          ctx.fillStyle = `rgb(${red}, ${green}, ${blue})`;
        }

        // Subtle brightness lift where |E| is strongest
        ctx.globalAlpha = 0.72 + Math.min(0.28, magnitude * 0.25);
        ctx.fillRect(
          originX + c * cellW,
          originY + r * cellH,
          cellW + 0.6,
          cellH + 0.6
        );
      }
    }
    ctx.globalAlpha = 1;

    // 2. Render transverse E-field vector arrows
    const arrowCols = 13;
    const arrowRows = Math.max(5, Math.round(arrowCols / Math.max(aspect, 0.7)));
    const maxArrowLen = Math.min(rectW / arrowCols, rectH / arrowRows) * 0.78;

    ctx.strokeStyle = '#0F172A';
    ctx.fillStyle = '#0F172A';
    ctx.lineWidth = 1.25;

    for (let r = 0; r < arrowRows; r += 1) {
      const v = 1 - (r + 0.5) / arrowRows;
      for (let c = 0; c < arrowCols; c += 1) {
        const u = (c + 0.5) / arrowCols;
        const { ex, ey, magnitude } = evaluateTransverseField(
          mode.type,
          mode.m,
          mode.n,
          aMm,
          bMm,
          u,
          v
        );
        if (magnitude < 0.08) continue;

        const cx = originX + u * rectW;
        const cy = originY + (1 - v) * rectH;
        const len = Math.min(1, magnitude) * maxArrowLen;
        // Canvas y points down, physics y points up
        const dx = (ex / magnitude) * len * 0.5;
        const dy = -(ey / magnitude) * len * 0.5;

        const x1 = cx - dx;
        const y1 = cy - dy;
        const x2 = cx + dx;
        const y2 = cy + dy;

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        // Arrowhead
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const headLen = Math.min(5, len * 0.38);
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(
          x2 - headLen * Math.cos(angle - Math.PI / 6),
          y2 - headLen * Math.sin(angle - Math.PI / 6)
        );
        ctx.lineTo(
          x2 - headLen * Math.cos(angle + Math.PI / 6),
          y2 - headLen * Math.sin(angle + Math.PI / 6)
        );
        ctx.closePath();
        ctx.fill();
      }
    }

    // 3. Metallic Conducting Wall Frame
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 3;
    ctx.strokeRect(originX, originY, rectW, rectH);

    // 4. Dimension annotations (a along bottom, b along left)
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1;
    ctx.font = '500 11px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';

    // Bottom dimension a
    const dimY = originY + rectH + 18;
    ctx.beginPath();
    ctx.moveTo(originX, dimY);
    ctx.lineTo(originX + rectW, dimY);
    ctx.moveTo(originX, dimY - 4);
    ctx.lineTo(originX, dimY + 4);
    ctx.moveTo(originX + rectW, dimY - 4);
    ctx.lineTo(originX + rectW, dimY + 4);
    ctx.stroke();
    ctx.fillText(`a = ${aMm.toFixed(2)} mm`, originX + rectW / 2, dimY + 14);

    // Left dimension b
    const dimX = originX - 18;
    ctx.beginPath();
    ctx.moveTo(dimX, originY);
    ctx.lineTo(dimX, originY + rectH);
    ctx.moveTo(dimX - 4, originY);
    ctx.lineTo(dimX + 4, originY);
    ctx.moveTo(dimX - 4, originY + rectH);
    ctx.lineTo(dimX + 4, originY + rectH);
    ctx.stroke();

    ctx.save();
    ctx.translate(dimX - 12, originY + rectH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(`b = ${bMm.toFixed(2)} mm`, 0, 0);
    ctx.restore();
  }, [mode, aMm, bMm]);

  const p = mode.propagation;
  const activeImpedance =
    mode.type === 'TE' ? p.teWaveImpedanceOhms : p.tmWaveImpedanceOhms;

  return (
    <div
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center"
      data-testid="field-cross-section"
      data-mode={mode.id}
    >
      <div className="lg:col-span-7 flex flex-col items-center">
        <canvas
          ref={canvasRef}
          className="w-full max-w-[540px] h-auto rounded-md border border-slate-200 bg-slate-50"
          aria-label={`Cross-section transverse electric field and longitudinal ${
            mode.type === 'TE' ? 'magnetic Hz' : 'electric Ez'
          } contour map for mode ${mode.label}`}
        />
        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-500">
          <span>Arrows: Transverse E-field (Ex, Ey)</span>
          <span aria-hidden="true">·</span>
          <span>
            Contour: Longitudinal {mode.type === 'TE' ? 'Hz' : 'Ez'} (+Blue / −Amber)
          </span>
        </div>
      </div>

      <div className="lg:col-span-5 space-y-3 border-t lg:border-t-0 lg:border-l border-slate-200 pt-4 lg:pt-0 lg:pl-5">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <div className="text-xs text-slate-500">Inspected Mode</div>
            <div className="text-2xl font-mono font-semibold text-slate-900">
              {mode.label}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-500">Status at {operatingFreqGhz} GHz</div>
            <div
              className={`text-sm font-semibold ${
                p.status === 'Propagating' ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {p.status === 'Propagating' ? '● Propagating' : '× Evanescent'}
            </div>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-2 border-t border-slate-100 text-xs">
          <div>
            <dt className="text-slate-500">Cutoff Frequency f_c</dt>
            <dd className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
              {formatGhz(mode.cutoffFrequencyGhz)} GHz
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Cutoff Wavelength λ_c</dt>
            <dd className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
              {formatMm(mode.cutoffWavelengthMm)} mm
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">
              {p.status === 'Propagating' ? 'Phase Constant β' : 'Attenuation α'}
            </dt>
            <dd className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
              {p.status === 'Propagating'
                ? `${formatRadPerM(p.phaseConstantRadPerM)} rad/m`
                : `${formatRadPerM(p.attenuationConstantNpPerM)} Np/m`}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Guide Wavelength λ_g</dt>
            <dd className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
              {p.guideWavelengthMm !== null ? `${formatMm(p.guideWavelengthMm)} mm` : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Phase Velocity v_p</dt>
            <dd className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
              {p.phaseVelocityMPerS !== null
                ? `${formatVelocity1e8(p.phaseVelocityMPerS)} × 10⁸ m/s`
                : 'Evanescent'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Group Velocity v_g</dt>
            <dd className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
              {p.groupVelocityMPerS !== null
                ? `${formatVelocity1e8(p.groupVelocityMPerS)} × 10⁸ m/s`
                : 'Evanescent'}
            </dd>
          </div>
          <div className="col-span-2 pt-1 border-t border-slate-100">
            <dt className="text-slate-500">
              {mode.type === 'TE' ? 'TE Wave Impedance Z_TE' : 'TM Wave Impedance Z_TM'}
            </dt>
            <dd className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
              {activeImpedance !== null ? `${formatOhms(activeImpedance)} Ω` : 'Evanescent (Reactive)'}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

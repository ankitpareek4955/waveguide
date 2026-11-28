import { NextRequest, NextResponse } from 'next/server';
import {
  analyzeWaveguide,
  formatAnalysisCsv,
  validateWaveguideInput,
} from '@/lib/waveguide/analyzer';
import type { WaveguideInput } from '@/lib/waveguide/types';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<WaveguideInput>;

    const input: WaveguideInput = {
      aMm: Number(body.aMm),
      bMm: Number(body.bMm),
      frequencyGhz: Number(body.frequencyGhz),
      mMax: Number(body.mMax),
      nMax: Number(body.nMax),
      epsilonR: body.epsilonR !== undefined ? Number(body.epsilonR) : 1.0,
      degeneracyToleranceGhz:
        body.degeneracyToleranceGhz !== undefined
          ? Number(body.degeneracyToleranceGhz)
          : 0.1,
    };

    const validation = validateWaveguideInput(input);
    if (!validation.valid) {
      return NextResponse.json(
        { error: validation.errors.join(' ') },
        { status: 400 }
      );
    }

    const analysis = analyzeWaveguide(input);
    const csv = formatAnalysisCsv(analysis);
    const filename = `waveguide_${input.aMm}x${input.bMm}mm_${input.frequencyGhz}GHz.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to export waveguide CSV.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

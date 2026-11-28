import { NextRequest, NextResponse } from 'next/server';
import { executeModeSearch, validateWaveguideInput } from '@/lib/waveguide/analyzer';
import type { SearchQueryType, SearchRequestPayload, WaveguideInput } from '@/lib/waveguide/types';

const ALLOWED_QUERY_TYPES: ReadonlySet<string> = new Set(['exact', 'below', 'range']);

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<SearchRequestPayload>;

    if (!body.input || typeof body.input !== 'object') {
      return NextResponse.json(
        { error: 'Waveguide input parameters are required.' },
        { status: 400 }
      );
    }

    if (!body.queryType || !ALLOWED_QUERY_TYPES.has(body.queryType)) {
      return NextResponse.json(
        { error: 'Query type must be one of: exact, below, range.' },
        { status: 400 }
      );
    }

    const input: WaveguideInput = {
      aMm: Number(body.input.aMm),
      bMm: Number(body.input.bMm),
      frequencyGhz: Number(body.input.frequencyGhz),
      mMax: Number(body.input.mMax),
      nMax: Number(body.input.nMax),
      epsilonR:
        body.input.epsilonR !== undefined ? Number(body.input.epsilonR) : 1.0,
      degeneracyToleranceGhz:
        body.input.degeneracyToleranceGhz !== undefined
          ? Number(body.input.degeneracyToleranceGhz)
          : 0.1,
    };

    const validation = validateWaveguideInput(input);
    if (!validation.valid) {
      return NextResponse.json(
        { error: validation.errors.join(' '), errors: validation.errors },
        { status: 400 }
      );
    }

    const payload: SearchRequestPayload = {
      input,
      queryType: body.queryType as SearchQueryType,
      modeQuery: typeof body.modeQuery === 'string' ? body.modeQuery : undefined,
      frequencyLimitGhz:
        body.frequencyLimitGhz !== undefined
          ? Number(body.frequencyLimitGhz)
          : undefined,
      minCutoffGhz:
        body.minCutoffGhz !== undefined ? Number(body.minCutoffGhz) : undefined,
      maxCutoffGhz:
        body.maxCutoffGhz !== undefined ? Number(body.maxCutoffGhz) : undefined,
    };

    const result = executeModeSearch(payload);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Mode search query failed.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

import { analyzeWaveguide } from '@/lib/waveguide/analyzer';
import WaveguideWorkspace from '@/components/waveguide/WaveguideWorkspace';

export default function HomePage() {
  // Server-side initial calculation for standard WR-90 X-Band waveguide at 10 GHz
  const initialAnalysis = analyzeWaveguide({
    aMm: 22.86,
    bMm: 10.16,
    frequencyGhz: 10.0,
    mMax: 4,
    nMax: 4,
    epsilonR: 1.0,
    degeneracyToleranceGhz: 0.1,
  });

  return <WaveguideWorkspace initialAnalysis={initialAnalysis} />;
}

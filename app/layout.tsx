import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'WaveguideLab — Rectangular Waveguide Propagation Analyzer',
  description:
    'Full-stack Next.js microwave engineering analyzer for rectangular waveguide TE/TM mode generation, cutoff ranking with Merge Sort, propagation characteristics, and binary/hash mode search (ECT 307).',
  openGraph: {
    title: 'WaveguideLab — Rectangular Waveguide Propagation Analyzer',
    description:
      'Analyze TE and TM modes, cutoff frequencies, dispersion curves, wave impedances, and propagation characteristics in rectangular waveguides.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'WaveguideLab — Rectangular Waveguide Propagation Analyzer',
    description:
      'Analyze TE and TM modes, cutoff frequencies, dispersion curves, wave impedances, and propagation characteristics in rectangular waveguides.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${plusJakarta.variable} ${ibmPlexMono.variable}`}>
      <body
        suppressHydrationWarning
        className="font-sans bg-[#F8FAFC] text-[#0F172A] antialiased selection:bg-blue-100 selection:text-blue-900"
      >
        {children}
      </body>
    </html>
  );
}

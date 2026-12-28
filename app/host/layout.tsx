import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'PlanetHike City Host',
  robots: { index: false, follow: false, nocache: true, noarchive: true },
};

export default function HostLayout({ children }: { children: React.ReactNode }) {
  return children;
}

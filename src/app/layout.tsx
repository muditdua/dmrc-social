import type { Metadata, Viewport } from 'next';
import './globals.css';
import './themes.css';
import OfflineBanner from '@/components/OfflineBanner';
import ServiceWorkerRegistrar from '@/components/ServiceWorkerRegistrar';

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#c0282c' };

export const metadata: Metadata = {
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg', apple: '/icon-192.png' },
  appleWebApp: { capable: true, title: 'Delhi Metro' },
  title: 'Delhi Metro Map',
  description: 'Delhi Metro and Noida Aqua Line route planner',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="frosted-glass" suppressHydrationWarning>
      <body>
        {children}
        <OfflineBanner />
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}

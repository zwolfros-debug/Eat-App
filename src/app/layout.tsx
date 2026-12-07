import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppProvider } from '@/lib/store';
import { ServiceWorker } from '@/components/ServiceWorker';

const SPLASH: [number, number, number][] = [
  [1179, 2556, 3], [1290, 2796, 3], [1170, 2532, 3], [1125, 2436, 3], [828, 1792, 2], [1284, 2778, 3], [1206, 2622, 3], [1320, 2868, 3],
];

export const metadata: Metadata = {
  title: 'OUR TABLE',
  description: 'Two people. One kitchen. Better dinners.',
  manifest: '/manifest.webmanifest',
  applicationName: 'OUR TABLE',
  appleWebApp: {
    capable: true, title: 'OUR TABLE', statusBarStyle: 'black-translucent',
    startupImage: SPLASH.map(([w, h, r]) => ({
      url: `/icons/splash-${w}x${h}.png`,
      media: `(device-width: ${w / r}px) and (device-height: ${h / r}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)`,
    })),
  },
  icons: { icon: '/icons/favicon-32.png', apple: '/icons/apple-touch-icon.png' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: 'device-width', initialScale: 1, maximumScale: 1, viewportFit: 'cover',
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#F8F4EC' }, { media: '(prefers-color-scheme: dark)', color: '#0E0D0C' }],
};

// Applies the saved theme before first paint (no flash).
const themeScript = `try{var t=JSON.parse(localStorage.getItem('ot.theme')||'"system"');if(t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="min-h-dvh font-sans">
        <AppProvider>{children}</AppProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}

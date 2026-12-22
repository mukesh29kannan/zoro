import type { Metadata, Viewport } from 'next';
import './globals.css';
import './workout-picker.css';
import './iphone.css';
import './apple-health.css';
import './features.css';
import './premium.css';
import './refinements.css';
import OfflineSupport from '@/components/offline-support';
export const metadata: Metadata = {
  title: 'FORM — Build your better.',
  description: 'Your personal training space. Plan, track, and see your progress.',
  applicationName: 'FORM',
  appleWebApp: { capable: true, title: 'FORM', statusBarStyle: 'black-translucent' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#000000' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}<OfflineSupport /></body></html>; }

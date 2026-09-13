import type { Metadata, Viewport } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'FORM — Build your better.', description: 'Your personal training space. Plan, track, and see your progress.' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#101211' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }

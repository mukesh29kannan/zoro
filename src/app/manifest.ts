import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'FORM — Personal Fitness',
    short_name: 'FORM',
    description: 'Your personal workout planner and training log.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#000000',
    theme_color: '#000000',
    icons: [
      { src: '/icons/form-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/form-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  };
}

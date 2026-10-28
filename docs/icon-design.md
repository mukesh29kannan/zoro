# FORM install icon

Generated with the built-in image-generation tool. Source artwork: `public/icons/form-master.png`. Run `node scripts/build-icons.mjs` to prepare the resized PNGs and favicon; the master artwork is preserved.

Generation prompt: A premium square app icon for FORM with a bold lowercase f monogram integrated with a dumbbell silhouette, electric lime #c7fa65, subtle dimensional highlights, full-bleed opaque near-black #101211 background, generous 20% safe padding, front-facing composition, no extra text, border, rounded outer corners, device or watermark.

Files: `src/app/apple-icon.png` (180px, automatically linked by Next.js), `public/apple-touch-icon.png` (fallback), `src/app/icon.png` (32px), `src/app/favicon.ico`, and `public/icons/form-192.png` / `form-512.png` (manifest). All PNG variants are square and opaque; iOS applies the home-screen mask.

The manifest uses the name FORM, standalone display, and a black launch background. Root metadata supplies Apple web app title and status-bar settings. This change adds install metadata, not an offline service worker.

On iPhone, open a reachable site URL in Safari and choose Share → Add to Home Screen. The phone's localhost refers to the phone, so the desktop preview URL is not the phone's installation URL. A hosted HTTPS URL is suitable for regular use. Existing home-screen bookmarks may cache their old icon; add a new shortcut to refresh it. Local workout records are specific to each browser origin.

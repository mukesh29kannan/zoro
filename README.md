# FORM — personal fitness tracking

Apple Health file imports are now available on Overview and Activity. See [the import guide](docs/apple-health-import.md) for iPhone export steps, supported metrics, the JSON/Shortcuts format and data-handling limits. This remains a browser-local import workflow.

A working mobile-first Next.js starter with a dark botanical / technical visual direction. All training data stays in this browser. No account or backend is required.

## Run

```sh
npm install
npm run dev
```

Open http://localhost:3000. Production: `npm run build`, then `npm start`. `npm run typecheck` verifies TypeScript. Node.js 22 is used for this project. The committed lockfile pins the installed dependency versions.

The handoff preview runs at http://localhost:3017 because another local application occupied the default localhost address. Run `npm run start -- --port 3017` to restart it after building.

### Verification

Production build and TypeScript checks passed. Nine domain tests cover completed-set volume, previous-performance draft creation, local dates, storage compatibility, Monday rotation boundaries, stable main lifts, frozen drafts, separate warm-up tracking, and all 66 local photos; run `node --experimental-strip-types --test tests/training.test.mjs` on Node 22. Browser checks covered a 393 × 852 phone viewport and desktop layout, single/all exercise views, technique tabs, warm-up and exercise-position persistence, partial-session completion, weekly previews, badges, step entry, and reload persistence. Disposable test records are isolated on the `127.0.0.1:3017` origin. Physical iPhone Safari testing has not been performed.

## Architecture and implementation plan

### Workout selection update

The dashboard now defaults to **Legs** as the requested starting routine. The weekly calendar remains unchanged. The new `WorkoutSelection` module previews the routine, opens an accessible **View Alternate Workouts** dropdown, switches between all five split days, and offers individual substitutions from the existing illustrated exercise library. Duplicate selections are excluded. **Start Workout** snapshots the chosen exercises, rebuilds the appropriate warm-ups, restores matching previous performance, and opens the one-at-a-time logger. An existing draft can be resumed or explicitly replaced; browsing alternatives alone never overwrites it. Selection changes are staged until starting and reset to Legs on a fresh page load.

Implementation: `src/components/workout-selection.tsx`, `src/lib/workout-selection.ts`, and `src/app/workout-picker.css`. Run all 13 domain tests with `node --experimental-strip-types --test tests/*.test.mjs`.

This starter uses **Next.js App Router**, TypeScript, and React. The server-rendered route/layout provide document metadata and the responsive shell; a client component owns browser storage and interactions. This is a small local application, so React state plus a dedicated persistence hook keeps the architecture straightforward.

1. **Foundation:** viewport/safe-area settings, design tokens, responsive desktop sidebar and mobile bottom navigation.
2. **Training:** five split days with an automatic A/B accessory rotation; a Monday-first Upper / Lower / Rest / Push / Pull / Legs / Rest schedule; optional session selection; three sets per exercise. A preview shows next week's variations. Main lifts stay consistent.
3. **Logging:** one exercise at a time by default, with an All exercises view for the entire session. Each exercise has Log sets and How to do it tabs, two real demonstration photos, and technique instructions. A persistent draft stores weight/reps, checked sets, warm-up completion, and current exercise. Only checked working sets enter training volume.
4. **Movement:** manually record or correct daily steps for today or previous dates; show the 10,000-step reference goal and seven-day history. Saving replaces that day's total rather than adding to it.
5. **Insights:** weekly workout count, total volume, last-seven-day charts, and expandable session history under Training. No fabricated sample progress is mixed into personal records.
6. **Achievements:** first workout, 10,000-step day, five completed workouts, and 10,000 kg cumulative volume. Completion opens an animated celebration.
7. **Resilience:** versioned storage, structural validation, failure messages, JSON export, keyboard focus containment, Escape dismissal, reduced-motion support, and safe-area spacing.

### Component breakdown

| File / component | Responsibility |
| --- | --- |
| `src/app/layout.tsx` | Root document, metadata, viewport and global CSS |
| `src/app/page.tsx` | App Router entry point |
| `src/components/fitness-app.tsx` | Dashboard, weekly plan, navigation, step dialog, set logger, session history, charts, achievements |
| `src/components/workout-session.tsx` | Guided warm-up and exercise flow, all-exercise list, details, photos, logging and partial-session review |
| `src/components/todays-plan.tsx` | Full session preview, this-week/next-week comparison, rotation explanation |
| `src/lib/exercise-catalog.json` | 33 locally bundled technique guides and photo paths |
| `public/exercises/` | 66 actual exercise demonstration photos, source attribution and Unlicense |
| `Stat` | Reusable metric card |
| `src/components/use-local-store.ts` | Hydration, validation, localStorage writes and storage error state |
| `src/lib/training.ts` | Data types, split templates, local calendar dates, draft creation, validation and volume calculation |
| `src/app/globals.css` | Design tokens, layouts, touch targets, breakpoints, motion preferences |

For a larger release, further split the main client component into `WeeklyPlan`, `WorkoutHero`, `StepTracker`, `ProgressChart`, `SessionHistory`, and `AchievementGrid`. The session flow and domain model already live separately.

### Weekly variety, preparation and image sources

`rotationForDate` chooses A or B by local calendar week, anchored to Monday, September 7, 2026. Rotation changes only on Mondays and repeats every two weeks. `weeklyExercises` selects the appropriate five-exercise plan. `createDraft` snapshots it, so an existing draft never silently changes at midnight or on a new week. Previous performance is matched by exact exercise name; different variations do not inherit an unrelated load.

Each session starts with easy stationary cycling, arm circles (upper/push/pull) or bodyweight squats (lower/legs), then light rehearsal sets of the first lift. Warm-ups have their own completion flags, separate from sets and volume. Their structure follows the dynamic-preparation approach described by [ACE Fitness](https://www.acefitness.org/resources/pros/expert-articles/5404/5-reasons-movement-preparation-is-an-effective-warm-up-strategy/).

The photographs and source technique instructions come from [Free Exercise DB](https://github.com/yuhonas/free-exercise-db), distributed under the Unlicense. Warm-up instructions are adapted to match this app's easy doses. All 66 images are served locally; no external image service, API key or generated exercise imagery is used. See `public/exercises/ATTRIBUTION.md` and `LICENSE.md`. To regenerate the selected catalog, download the upstream combined dataset to `tmp/exercises.json` and run `node scripts/prepare-exercises.mjs --download`.

The existing `form.v1` data format remains supported. New draft/session fields (`rotation`, `warmups`, `activeIndex`) are optional and validated. Old drafts keep their exercises and receive the warm-up flow on resumption.

## Design system

### iPhone interface update

`src/app/iphone.css` adds an iOS-inspired dark presentation: system-font typography, grouped rounded cards, a floating translucent tab bar, segmented controls, larger touch targets, native select controls, and safe-area-aware bottom sheets. This remains a responsive web app, not a native iOS application. Motion's shared tab indicator, section entrances, session sheets and exercise transitions complement CSS press and completion feedback. A `MotionConfig reducedMotion="user"` boundary and CSS media queries respect reduced motion; reduced transparency is supported where the browser exposes it. No simulated status bar or unsupported haptic API is used.

- **Canvas:** `#101211`; panels `#191c19`; separators `#2b2e29`.
- **Accent:** electric lime `#c5f467`, reserved for the primary action, active navigation, completed sets and earned achievements.
- **Text:** warm white `#f1f3ec`, secondary sage `#90958b`.
- **Typography:** Manrope for display and headings; DM Sans for controls/body; sans-serif fallback. Google Fonts is optional at runtime; self-host the font files for a fully network-independent appearance.
- **Spacing:** 4/8/12/16/24/32/40 px rhythm. Cards use 10–13 px radii; dialogs use 20 px.
- **Mobile:** fluid widths with 600/800/1150 px adaptations, no hard-coded device dimensions. Designed for contemporary iPhone portrait widths and responsive down to 320 px. Safe-area insets protect bottom navigation. Primary controls and set inputs are at least 44–48 px; numeric input text is 16 px to avoid iOS focus zoom. Some secondary icon controls are compact.
- **Motion:** short press states, modal fades, chart transitions and a spring-like completion reveal. Reduced-motion preferences disable CSS motion and chart animation and remove the completion scale transition.
- **Visual language:** restrained orbit artwork rendered in CSS/SVG, oversized session typography, subtle green depth and compact technical labels. No external image assets are required.

## Critical code patterns

### Hydrate only in the browser

The hook reads after mount so server rendering never accesses `window`. Writes happen directly in the update handler rather than in a mount effect, avoiding overwriting existing data with defaults before hydration.

```tsx
useEffect(() => {
  const raw = localStorage.getItem('form.v1');
  if (raw) {
    const parsed: unknown = JSON.parse(raw);
    if (isStore(parsed)) setData(parsed);
  }
  setReady(true);
}, []);

function update(next: Store) {
  setData(next);
  localStorage.setItem('form.v1', JSON.stringify(next));
}
```

The actual hook wraps reads and writes in `try/catch` and displays an error when persistence fails. After a write failure the current session remains in memory so it can be exported.

### Logging and overload comparison

```tsx
const draft = structuredClone(data.draft!);
draft.exercises[exerciseIndex].sets[setIndex].weight = weight;
update({ ...data, draft });
```

New drafts copy the most recent logged reps and weights for each exercise, clearing completion flags. The UI prints all previous working sets beside the current inputs; this supports comparing like-for-like performance without automatically prescribing heavier loads. Weight is entered in kg; bodyweight exercises can use 0 kg. Volume is external load × repetitions and therefore does not estimate bodyweight tonnage.

```ts
const completedVolume = exercise.sets.reduce(
  (sum, set) => sum + (set.done ? set.weight * set.reps : 0),
  0
);
```

### Celebration

```tsx
<motion.section
  initial={{ scale: reduceMotion ? 1 : 0.8 }}
  animate={{ scale: 1 }}
>
  <Trophy />
  <h2>Stronger than yesterday.</h2>
</motion.section>
```

## Libraries

- **Next.js App Router:** routing, server/client boundaries and production builds. [Official docs](https://nextjs.org/docs/app/getting-started).
- **Motion for React:** modal and completion animation; the current name for Framer Motion. [Official docs](https://motion.dev/docs/react).
- **Recharts:** responsive React/SVG area charts and tooltips. [Responsive sizing](https://recharts.github.io/en-US/guide/sizes/). Chart.js is an alternative if you later need dense canvas charts; this small dashboard does not need both.
- **Lucide React:** consistent lightweight SVG icon components.
- **Native localStorage:** sufficient for a personal text-based log. Consider IndexedDB when adding large histories, photos or more complex local queries.

## Scope and next iterations

- Step tracking currently means **manual entry** from your phone/watch. This starter does not read pedometer or Apple Health data.
- Local persistence is specific to this browser and origin. Clearing browser data removes records. Use the header download button for a JSON backup. Restore/import and cross-device synchronization are not implemented.
- Use one active browser tab for logging; concurrent-tab conflict resolution is not implemented.
- There is no service worker or offline app-shell cache yet. Stored records survive reloads, but reopening the application still requires its assets to be available. Add a manifest, icons and service worker for a fuller installed experience.
- The split and 10,000-step goal are starter defaults. Plan editing, adjustable goals, lbs conversion, rest timers, per-exercise trend charts and program progression settings are sensible next iterations.
- Session records use local calendar dates. A draft completed after midnight is assigned to its completion date.
- This implementation has no backend or telemetry. The optional font stylesheet contacts Google Fonts.

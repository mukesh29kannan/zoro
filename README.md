# FORM — personal fitness tracking

A mobile-first Next.js / React / TypeScript fitness tracker with the existing black, rounded iPhone-style surfaces, lime accents, Motion transitions and reduced-motion support. Records stay in the browser; there is no account, backend or telemetry.

## Run and verify 

Use Node.js 22 or newer.

```sh
npm ci
npm run dev
npm test
npm run typecheck
npm run build
npm start
```

Browser tests run against a production build on an isolated `127.0.0.1:3024` origin:

```sh
npx playwright install chromium
npm run build
npm run test:e2e
```

The browser suite uses Chromium with mobile and desktop viewports. It is not a substitute for testing on a physical iPhone Safari.

## First visit and training plans

First-time visitors enter their name and can optionally add a birth date, height (cm) and weight (kg). They can then answer four training questions (experience, available days, goal and equipment), choose a split directly, or build their own. Suggestions are explained and can be overridden. Once a plan is saved, returning visits open the dashboard directly. Existing records without preferences retain the original hybrid split.

The presets include two- and three-day full body, four-day upper/lower, three- and six-day push/pull/legs, the original five-day upper/lower × PPL hybrid, five-day body-part and six-day Arnold splits. Dumbbell and home bodyweight options are also included. Home sessions now combine squats/lunges, push-up variations, bridges and core movements. Check the listed equipment for each movement; some home-friendly exercises require a bench, sturdy step, bands or pull-up bar. Home sessions use preparation that does not require a stationary bike.

Use **Change split** on the dashboard or the settings control in the header at any time. Switching splits keeps completed history and an unfinished workout. Starting a replacement workout asks explicitly before replacing the draft.

The custom builder supports seven calendar weekdays, training/recovery toggles, session names, 1–12 unique exercises per training day and exercise ordering. It saves reusable custom splits, which can be selected and edited later. Every exercise starts with three working sets. All presets and custom selections use the same local illustrated exercise gallery.

The original hybrid retains its Monday-based A/B accessory rotation. Other presets and custom splits keep their selected exercises. A started draft snapshots its exercises and remains stable across plan and calendar changes.

## Profile and personalization

Use the profile control in the header (or desktop sidebar) to edit the name, birth date and optional measurements. Existing users without a profile keep their dashboard and see an invitation to add details. Removing optional measurements is supported. Age is derived from local calendar birthdays.

Name, age and supplied measurements are shown alongside split selection. Experience, available days, goals and equipment drive the starting-schedule rules; height and weight are optional references and are not used to invent body-size-based training prescriptions. Names personalize greetings, the sidebar, workout encouragement and completion messages. Profile data stays local and is included in exports.

## Exercise previews and insights

The gallery includes home/gym filters, equipment and muscle filters, search and incremental loading.

Tap an exercise in the pre-workout preview, plan preview, custom builder, Library or session history to open its detail sheet. Starting a workout is not required to inspect an exercise. Details include two local photos, equipment, muscles, technique instructions and source attribution.

Insights use completed working sets only: workout count, set count, total external-load volume (kg × repetitions), heaviest set, first-to-latest heaviest-load change, a chronological load chart and exercise history. Bodyweight sets entered as 0 kg count as completed work without estimating bodyweight tonnage. A load change is not a repetition-adjusted strength estimate. Empty histories remain empty; the app does not invent progress.

During workouts, short original motivational lines address the user by name at intervals and after progress changes. A Pause/Resume control freezes the current line. Reduced-motion preferences remove the animation and disable automatic rotation. Quotes do not affect logging or persistence.

The workout logger supports guided warm-ups, one-at-a-time and all-exercise views, previous matching exercise performance, partial session saving and persistent exercise position. Warm-ups are independent from working sets and lifting volume.

## Backups and moving to another phone

Open the header **Backup and transfer data** control (also available under Training). On a fresh device, backup import is available directly on the welcome screen.

1. **Export all data** on the original device. Save or share the downloaded JSON file.
2. Open FORM on the other device and choose **Import backup**.
3. Review the plan, session count, step records, custom splits, unfinished workout and imported Health activity.
4. Choose **Restore this backup**. The receiving browser continues with the imported plan, history and exact unfinished draft, including weights, reps, checked sets, warm-ups and exercise position. Profile details are included. Profile-only backups resume plan setup, while older logs retain their original split.

Restore replaces the receiving device's current data. Export that data first to retain both copies. It does not merge independent histories. Legacy raw `form.v1` exports are accepted and use the original split. New exports include a FORM format/version envelope. Unsupported or malformed backups are rejected without changing current records. Apple Health summary JSON and FORM backups are different file formats and have separate import controls.

A successful restore retains the previous complete archive, including its latest unfinished workout, in `form.recovery`. Use **Review previous saved data** in Backup and transfer to inspect and restore it. Unreadable recovery sources can be downloaded instead. If storage is full, restore fails without replacing current records. Unreadable stored data is protected from ordinary writes and can be downloaded as its original JSON text. There is no automatic cloud backup or synchronization; repeat export/import to transfer later changes.

## Persistence and resilience

- Data is validated on hydration and restore, including dates, finite nonnegative values, session identifiers, draft position and custom plan structure.
- Draft input writes are batched over 350 ms. Completing sessions and other deliberate saves flush immediately. Page hiding/unloading also flushes pending edits.
- Complete saves use a single archive write as the commit point. Live draft overlays belong to a specific archive revision, so interrupted cleanup cannot resurrect a finished workout or attach an old draft to imported records.
- Failed writes leave current work in memory and show an export warning. Do not close the browser without exporting if saving fails.
- Cross-tab changes are detected through storage events and a comparison before writing. Stale tabs pause writes and offer export/reload instead of silently replacing changed records. This is conservative conflict protection, not collaborative multi-tab merging.
- Calendar displays refresh every 30 seconds and when visibility changes. Completed workouts use the actual local completion date. Weekly totals exclude future-dated records.
- Native modal sheets manage focus, Escape dismissal and background interaction. The workout and step dialogs also contain keyboard focus and make the dashboard inert.

## Apple Health

File import supports steps, walking/running distance, active energy and recorded workouts. XML is read in chunks, with progress and cancellation. Choose one source, preview it and confirm before saving. Imports are local and do not establish a HealthKit connection. See [the Apple Health guide](docs/apple-health-import.md) for export steps, formats, aggregation and limitations.

## Offline and installation

The manifest and icons support home-screen installation. Production builds register a service worker on HTTPS or localhost. After its initial online installation finishes, it caches the app shell, bundled scripts/styles (including unopened settings and editor chunks), icons and exercise photographs for offline reopening. Data stays in localStorage and is never placed in the service-worker cache. The worker is disabled during development. Updates apply only on request and flush pending edits before reloading. Initial installation does not interrupt onboarding. The build generates the offline asset manifest automatically. Storage eviction, denied caching and private-browser restrictions can still affect offline availability; export backups for durable transfer.

The interface uses system fonts, with no external font request. Main application and exercise assets are served locally.

## Architecture

| Module | Responsibility |
| --- | --- |
| `src/app/layout.tsx`, `page.tsx`, `manifest.ts` | App Router shell, metadata, styles, installation |
| `src/components/fitness-app.tsx` | Dashboard, navigation and application coordination |
| `src/components/program-setup.tsx` | Welcome flow, questionnaire, split browser and custom builder |
| `src/components/exercise-library.tsx` | Searchable/filterable gallery, detail sheets and progress |
| `src/components/workout-selection.tsx` | Pre-start preview, substitutions, resume/replace |
| `src/components/workout-session.tsx` | Warm-ups, set logging, technique photos and partial finish |
| `src/components/data-transfer.tsx` | Backup file review, export and restore |
| `src/components/use-local-store.ts` | Hydration, protected storage, deferred draft writes and conflicts |
| `packages/form-core/` | Shared training, plans, records, units, validation and backup rules used by web and native |
| `src/lib/*.ts` | Web re-exports of the shared core |
| `packages/form-core/browser-storage.ts` | Revisioned browser persistence, atomic commits and previous-archive recovery |
| `src/components/session-history.tsx` | Search, date ranges, pagination and session actions |
| `src/app/error.tsx` | Render recovery and export of the latest in-memory records |
| `iphone/` | Expo native companion; see its README for setup and device testing |
| `src/lib/programs.ts` | Presets, custom plan schema, questionnaire rules and exercise insights |
| `src/components/profile-editor.tsx`, `src/lib/profile.ts` | Profile setup, editing, validation and local age calculation |
| `src/components/workout-encouragement.tsx` | Pausable, personalized workout quotes with reduced-motion behavior |
| `src/lib/exercise-names.ts` | Generated exercise names and home eligibility for validation and warm-ups |
| `src/lib/backup.ts` | Portable and legacy backup formats |
| `src/lib/health-import.ts` | Chunked XML, summary JSON, validation and Health merges |
| `src/components/sheet.tsx` | Accessible native dialog wrapper |
| `public/sw.js`, `src/components/offline-support.tsx` | Production offline shell caching |
| `src/app/features.css` | Responsive extensions using the existing theme |

## Exercise assets

The 100 local guides and 200 photographs come from [Free Exercise DB](https://github.com/yuhonas/free-exercise-db), under the Unlicense. See `public/exercises/ATTRIBUTION.md` and `LICENSE.md`. No generated exercise photography or external image service is used.

To regenerate, download the upstream combined dataset to `tmp/exercises.json` and run `node scripts/prepare-exercises.mjs --download`. The script also regenerates the offline image list. Change the service-worker cache version when changing its precached assets in a release.

## Logging and history

Training history supports all sessions, ten at a time, with search across exercises, workout names, dates and notes, plus 7/30/90-day filters. Open a session to inspect its sets, edit or delete it, or share a card. Undo preserves unrelated changes made after the original action.

Timed exercises track seconds separately from repetitions. Their insights show total and best hold time; they do not generate lifting volume, rep-based records or estimated one-rep maximums. The stopwatch and rest timer use elapsed wall time so backgrounding a phone does not pause the clock accidentally. Completed sets require confirmation before an exercise is replaced.

Settings include kilograms/pounds, step goals, rest duration, bar weight and reminders. Stored weights remain kilograms; display conversion does not rewrite history. Body-weight entries support historical dates without replacing the latest measurement in the profile.

The web and native apps share domain rules. Native checks can be run from `iphone/`:

```sh
node --experimental-strip-types --import ./tests/ts-loader.mjs --test tests/domain.test.mjs
```

## Remaining product scope

No automatic device sync or account system is implemented. Health workouts remain separate from lifting logs. Weekly planning is a schedule template rather than a medical or individualized coaching assessment.

# Apple Health in the web app

Open **Activity → Apple Health → Import Apple Health** (also available on Overview).

## Export from iPhone

1. In Health, tap your profile picture and **Export All Health Data**. Save the archive to Files.
2. Tap the ZIP in Files to unzip it. Inside `apple_health_export`, select `export.xml` using FORM's import picker.
3. Choose the last 7, 30 or 90 days before selecting a file. There is no file-size cutoff. XML is read in 512 KB chunks, with progress and a Cancel button; ZIPs must be extracted first.
4. If the file has multiple activity sources, explicitly select one. Phone and Watch sources are not added together.
5. Review daily totals and workout counts, then **Confirm import**. The dashboard checkbox controls whether imported steps replace existing step totals for matching dates.

Source: [Apple — Share your Health data](https://support.apple.com/guide/iphone/share-your-health-data-iph5ede58c3d/ios).

## What is imported

- Step counts.
- Walking/running distance, converted from m/mi/km to km.
- Active energy, converted from kJ/kcal to kcal.
- Workout type, start date/time and duration. Workout records remain separate from gym exercise logs and lifting volume.

No heart-rate, medical, location-route or other unrelated health records are saved. The source file is read locally and is never uploaded by FORM. Only selected activity aggregates and workout records are stored under the existing `form.v1` key and included in backup exports. This is manual import; there is no direct HealthKit connection, automatic refresh or write-back to Health.

Daily values are grouped by the sample start date written in the export; samples spanning midnight are not split. Exact duplicate source samples are ignored. Single-source sums may differ from Health's merged/de-duplicated totals, especially when samples overlap or devices/apps report the same movement. Import a trusted daily summary if you need already-reconciled totals.

Re-importing replaces the imported summaries for the same dates instead of adding them again. Earlier dates are retained. Exact workout records are deduplicated, with the latest 1,000 retained; the UI shows the latest 20. There is no synchronization of deleted records or changing device-source priorities with Health. The displayed source is the most recent import source.

## Small JSON file / Shortcuts

For a smaller export, create a Shortcut using **Find Health Samples**, filtering Steps to a calendar day and a single source where available. Sum the values, format that date as `yyyy-MM-dd`, and save the following as JSON text. Do not sum overlapping sources. A sample-file download is available inside FORM.

```json
{
  "days": [
    { "date": "2026-10-29", "steps": 6500, "distanceKm": 4.2, "activeEnergyKcal": 210 }
  ]
}
```

Example numbers are fictional. Only `date` and at least one metric are needed. Steps must be a nonnegative integer; distance and energy are optional nonnegative numbers. Use a single total per date. JSON currently supports daily totals only, not workouts. Shortcut permissions and execution happen in the Shortcuts app; FORM does not install, sign, schedule or run a Shortcut.

Source: [Apple — Find and Filter actions](https://support.apple.com/en-ph/guide/shortcuts/apd3c845e881/ios).

## Implementation

`src/lib/health-import.ts` parses only supported XML attributes and summary JSON. XML declarations of custom entities are rejected; no external XML resources are loaded. The XML parser incrementally decodes UTF-8 and carries incomplete tags across chunk boundaries. Comments and CDATA are skipped without retaining their full contents. Only selected-date metrics, workout records and their deduplication keys are retained; the entire XML is never loaded as a string. There is no file-size or activity-record-count cutoff. Real device memory and processing time still apply to retained records. JSON daily summaries use a whole-file read. `src/components/apple-health.tsx` owns progress, cancellation, preview, source choice and confirmation. Closing or unmounting the importer cancels an active XML read. The store's optional `health` field is validated on reload, preserving legacy logs. Persistence failures remain visible and require exporting an in-memory backup.

Run `node --experimental-strip-types --test tests/*.test.mjs` for the domain tests. No real health data is used by the checked-in tests.

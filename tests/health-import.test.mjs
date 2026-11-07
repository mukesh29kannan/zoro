import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHealthExport, parseHealthFile, createHealthXmlParser, parseHealthSummary, isHealthSnapshot, mergeHealth } from '../src/lib/health-import.ts';
import { initialStore, isStore } from '../src/lib/training.ts';

const record = (type, value, unit, source = 'iPhone', date = '2026-10-29', time = '09:00:00') => `<Record type="HKQuantityTypeIdentifier${type}" sourceName="${source}" startDate="${date} ${time} +0530" endDate="${date} 09:10:00 +0530" value="${value}" unit="${unit}"/>`;
const xml = body => `<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE HealthData []><HealthData locale="en_IN">${body}</HealthData>`;
const parse = body => parseHealthExport(xml(body), '2026-10-01', '2026-10-29');

test('XML aggregates per day and source, converts units, ignores unrelated health records', () => {
  const result = parse(record('StepCount', 120, 'count') + record('StepCount', 80, 'count', 'iPhone', '2026-10-29', '10:00:00') + record('StepCount', 200, 'count', 'Watch') + record('DistanceWalkingRunning', 1, 'mi') + record('ActiveEnergyBurned', 418.4, 'kJ') + record('HeartRate', 75, 'count/min') + record('BodyMass', 80, 'kg'));
  assert.equal(result.sources.iPhone.days['2026-10-29'].steps, 200);
  assert.equal(result.sources.Watch.days['2026-10-29'].steps, 200);
  assert.equal(result.sources.iPhone.days['2026-10-29'].distanceKm, 1.609344);
  assert.ok(Math.abs(result.sources.iPhone.days['2026-10-29'].activeEnergyKcal - 100) < 1e-9);
  assert.deepEqual(Object.keys(result.sources.iPhone.days['2026-10-29']).sort(), ['activeEnergyKcal', 'distanceKm', 'steps']);
});

test('duplicate XML samples are not summed twice and samples outside range are excluded', () => {
  const sample = record('StepCount', 200, 'count');
  const result = parse(sample + sample + record('StepCount', 900, 'count', 'iPhone', '2026-09-01') + record('StepCount', 900, 'count', 'iPhone', '2026-10-30'));
  assert.equal(result.sources.iPhone.days['2026-10-29'].steps, 200);
  assert.equal(Object.keys(result.sources.iPhone.days).length, 1);
});

test('bad values and unsupported units are skipped without converting them into totals', () => {
  const result = parse(record('StepCount', 10, 'count') + record('StepCount', -1, 'count') + record('StepCount', 1.2, 'count') + record('DistanceWalkingRunning', 10, 'feet') + record('ActiveEnergyBurned', 'Infinity', 'kcal'));
  assert.equal(result.skipped, 4);
  assert.deepEqual({ ...result.sources.iPhone.days['2026-10-29'] }, { steps: 10 });
});

test('workout records retain type, date and duration independently from lifting logs', () => {
  const result = parse('<Workout workoutActivityType="HKWorkoutActivityTypeTraditionalStrengthTraining" sourceName="iPhone" startDate="2026-10-29 09:00:00 +0530" endDate="2026-10-29 09:30:00 +0530" duration="1800" durationUnit="s"/>');
  assert.equal(result.sources.iPhone.workouts[0].minutes, 30);
  assert.equal(result.sources.iPhone.workouts[0].type, 'Traditional Strength Training');
  assert.equal(Object.keys(result.sources.iPhone.days).length, 0);
});

test('JSON summaries accept zero totals but reject duplicate dates, negatives and invalid days', () => {
  const result = parseHealthSummary('{"days":[{"date":"2026-10-29","steps":0,"distanceKm":0}]}', '2026-10-01', '2026-10-29');
  assert.equal(result.sources['Apple Health daily summary'].days['2026-10-29'].steps, 0);
  for (const days of [[{ date: '2026-02-30', steps: 1 }], [{ date: '2026-10-29', steps: -1 }], [{ date: '2026-10-29', steps: '500' }], [{ date: '2026-10-29', steps: 1 }, { date: '2026-10-29', steps: 2 }]]) {
    assert.throws(() => parseHealthSummary(JSON.stringify({ days }), '2026-01-01', '2026-12-31'));
  }
});

test('re-import replaces daily totals and deduplicates exact workouts', () => {
  const workout = { id: 'same', type: 'Walking', date: '2026-10-29', start: '2026-10-29 09:00:00 +0530', minutes: 20 };
  const old = { importedAt: '2026-10-29T10:00:00Z', source: 'iPhone', days: { '2026-10-28': { steps: 600 }, '2026-10-29': { steps: 100 } }, workouts: [workout] };
  const next = { ...old, days: { '2026-10-29': { steps: 200 } } };
  const merged = mergeHealth(old, next);
  assert.equal(merged.days['2026-10-29'].steps, 200);
  assert.equal(merged.days['2026-10-28'].steps, 600);
  assert.equal(merged.workouts.length, 1);
  assert.equal(old.days['2026-10-29'].steps, 100);
  assert.ok(isHealthSnapshot(merged));
  assert.ok(isStore({ ...initialStore, health: merged }));
  assert.ok(isStore(initialStore));
  assert.equal(isStore({ ...initialStore, health: { ...merged, days: { bad: { steps: 1 } } } }), false);
});

test('non-Health files, external entity definitions and empty exports are rejected', () => {
  assert.throws(() => parseHealthExport('<wrong/>', '2026-01-01', '2026-12-31'));
  assert.throws(() => parseHealthExport('<!ENTITY x SYSTEM "https://example.com"><HealthData></HealthData>', '2026-01-01', '2026-12-31'));
  assert.throws(() => parse(''));
});

test('streamed XML handles one-character boundaries, declarations, comments and quoted angle brackets', () => {
  const parser = createHealthXmlParser('2026-10-01', '2026-10-29');
  const content = `<?xml version="1.0"?><!DOCTYPE HealthData [<!ELEMENT HealthData ANY>]><HealthData><!--${record('StepCount', 999, 'count')}--><![CDATA[${record('StepCount', 999, 'count')}]]>${record('StepCount', 123, 'count', 'iPhone > Personal')}</HealthData>`;
  for (const char of content) parser.write(char);
  assert.equal(parser.finish().sources['iPhone > Personal'].days['2026-10-29'].steps, 123);
});

test('chunked file import accepts XML larger than 40 MB without reading the whole file as text', async () => {
  const historical = record('StepCount', 1, 'count', 'iPhone', '2020-01-01') + '\n';
  const repeats = Math.ceil(42 * 1024 * 1024 / historical.length);
  class ChunkOnlyBlob extends Blob { text() { throw new Error('Whole-file reads are forbidden in this test'); } }
  const file = new ChunkOnlyBlob(['<HealthData>', historical.repeat(repeats), record('StepCount', 7654, 'count', 'Téléphone 📱'), '</HealthData>']);
  assert.ok(file.size > 40 * 1024 * 1024);
  const progress = [];
  const parsed = await parseHealthFile(file, '2026-10-01', '2026-10-29', { onProgress: percent => progress.push(percent) });
  assert.equal(parsed.sources['Téléphone 📱'].days['2026-10-29'].steps, 7654);
  assert.equal(Object.keys(parsed.sources).length, 1);
  assert.equal(progress.at(-1), 100);
  assert.ok(progress.length > 2);
  assert.ok(progress.every((n, i) => i === 0 || n >= progress[i - 1]));
});

test('cancelling a file import stops before returning a preview', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(parseHealthFile(new Blob([xml(record('StepCount', 10, 'count'))]), '2026-10-01', '2026-10-29', { signal: controller.signal }), { name: 'AbortError' });
});

test('truncated streamed XML is rejected even when a valid activity record was read', async () => {
  await assert.rejects(parseHealthFile(new Blob(['<HealthData>', record('StepCount', 10, 'count')]), '2026-10-01', '2026-10-29'), /incomplete or invalid/);
});

test('malformed nesting and invalid attributes are rejected even after a usable record', () => {
  for (const suffix of ['<Broken></HealthData>', '<Broken></Other></HealthData>', '<Record broken></Record></HealthData>', '<Record value="1" value="2"/></HealthData>']) {
    assert.throws(() => parseHealthExport('<HealthData>' + record('StepCount', 10, 'count') + suffix, '2026-10-01', '2026-10-29'), /incomplete or invalid/);
  }
});

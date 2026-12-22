import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';

test('editing a session note preserves imported duration-only timed sets', async ({ page }) => {
  const session = {
    id: 'imported-hold', date: '2025-01-01', name: 'Imported mixed session',
    exercises: [
      { name: 'Plank', kind: 'timed', sets: [{ weight: 0, reps: 0, durationSec: 45, done: true }] },
      { name: 'Bench press', sets: [{ weight: 40, reps: 8, done: true }] },
    ],
  };
  const data = { version: 1, sessions: [session], steps: {}, draft: null,
    profile: { name: 'Jordan' }, preferences: { programId: 'full-3', customPrograms: [] } };
  await page.goto('/');
  await page.getByLabel('Choose FORM backup').setInputFiles({ name: 'duration-only.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await page.getByRole('button', { name: 'Restore this backup' }).click();
  await page.locator('.mobile-nav:visible, .sidebar:visible').getByRole('button', { name: 'Training', exact: true }).click();
  const history = page.getByRole('region', { name: 'Workout history' });
  await history.locator('summary').click();
  await history.getByRole('button', { name: 'Edit / Delete' }).click();
  const editor = page.getByRole('dialog', { name: 'Edit Imported mixed session', exact: true });
  await expect(editor.getByRole('spinbutton', { name: 'Plank set 1 seconds' })).toHaveValue('45');
  await editor.getByRole('textbox', { name: 'Session note', exact: true }).fill('A note, without changing any sets');
  await editor.getByRole('button', { name: 'Save changes' }).click();
  await expect(history.getByRole('button', { name: 'Plank', exact: true })).toBeVisible();
  await expect(history).toContainText('45s');
  await page.reload();
  await page.locator('.mobile-nav:visible, .sidebar:visible').getByRole('button', { name: 'Training', exact: true }).click();
  await page.getByRole('region', { name: 'Workout history' }).locator('summary').click();
  await expect(page.getByRole('region', { name: 'Workout history' })).toContainText('45s');
});

test('restoring over a corrupt standalone draft keeps its original available for download', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('form.v1')) localStorage.setItem('form.draft.v1', '{unfinished original');
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Your records are protected.' })).toBeVisible();
  const recovery = page.locator('.recovery-panel');
  const incoming = { version: 1, sessions: [], steps: {}, draft: null,
    profile: { name: 'Jordan' }, preferences: { programId: 'full-3', customPrograms: [] } };
  await recovery.getByLabel('Choose FORM backup').setInputFiles({ name: 'valid.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(incoming)) });
  await recovery.getByRole('button', { name: 'Restore this backup' }).click();
  await page.getByRole('button', { name: 'Backup and transfer data' }).click();
  const transfer = page.getByRole('dialog', { name: 'Backup and transfer', exact: true });
  await expect(transfer.getByRole('button', { name: 'Review previous saved data' })).toHaveCount(0);
  const pending = page.waitForEvent('download');
  await transfer.getByRole('button', { name: 'Download previous original file' }).click();
  const file = await pending;
  const original = JSON.parse(await fs.readFile((await file.path())!, 'utf8'));
  expect(original.archive).toBeNull();
  expect(original.draft).toBe('{unfinished original');
});

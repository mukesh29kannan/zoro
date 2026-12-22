import { test, expect, type Page } from '@playwright/test';
import { initialStore, type Store } from '../../packages/form-core/training';
import { readPersistedStore } from '../../packages/form-core/browser-storage';

const base: Store = { ...initialStore, profile: { name: 'Jordan' }, preferences: { programId: 'full-3', customPrograms: [] } };
async function seed(page: Page, data: Store) {
  await page.addInitScript(value => {
    if (!localStorage.getItem('form.v1')) localStorage.setItem('form.v1', JSON.stringify(value));
  }, data);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Build your better.' })).toBeVisible();
}
async function saved(page: Page) {
  return readPersistedStore(await page.evaluate(() => ({ mainRaw: localStorage.getItem('form.v1'), draftRaw: localStorage.getItem('form.draft.v1') })));
}
async function training(page: Page) {
  await page.locator('.mobile-nav:visible, .sidebar:visible').getByRole('button', { name: 'Training', exact: true }).click();
}

test('history reaches older sessions, searches notes, filters dates and edits timed seconds', async ({ page }) => {
  await seed(page, { ...base, sessions: Array.from({ length: 25 }, (_, i) => ({
    id: `history-${i}`, date: `2025-01-${String(i + 1).padStart(2, '0')}`, name: `Hold session ${i + 1}`,
    note: i === 0 ? 'First milestone' : undefined,
    exercises: [{ name: 'Plank', kind: 'timed', sets: [{ weight: 10, reps: 45, durationSec: 45, done: true }] }],
  })) });
  await training(page);
  const history = page.getByRole('region', { name: 'Workout history' });
  await expect(history.locator('details.session')).toHaveCount(10);
  await history.getByRole('button', { name: /Show more sessions/ }).click();
  await history.getByRole('button', { name: /Show more sessions/ }).click();
  await expect(history.locator('details.session')).toHaveCount(25);
  await history.getByRole('textbox', { name: 'Search workout history' }).fill('First milestone');
  await expect(history.locator('details.session')).toHaveCount(1);
  await history.locator('summary').click();
  await expect(history).toContainText('45s');
  await history.getByRole('button', { name: 'Edit / Delete' }).click();
  const editor = page.getByRole('dialog', { name: 'Edit Hold session 1', exact: true });
  await editor.getByRole('spinbutton', { name: 'Plank set 1 seconds', exact: true }).fill('90');
  await editor.getByRole('button', { name: 'Save changes' }).click();
  await expect(history).toContainText('1m 30s');
  expect((await saved(page)).sessions[0].exercises[0].sets[0].durationSec).toBe(90);
  await history.getByRole('button', { name: 'Plank', exact: true }).click();
  const details = page.getByRole('dialog', { name: 'Plank', exact: true });
  await expect(details).toContainText('TOTAL HOLD TIME');
  await expect(details).not.toContainText('EST. 1 REP MAX');
  await page.keyboard.press('Escape');
  await history.getByRole('combobox', { name: 'Filter workout history' }).selectOption('7');
  await expect(history).toContainText('No matching sessions.');
});

test('restoring empty data retains the complete previous draft for recovery on welcome', async ({ page }) => {
  const draft = { name: 'Saved hold', exercises: [{ name: 'Plank', kind: 'timed' as const, sets: [{ weight: 0, reps: 50, durationSec: 50, done: true }] }] };
  await seed(page, { ...base, draft, steps: { '2025-01-01': 4567 } });
  await page.getByRole('button', { name: 'Backup and transfer data' }).click();
  await page.getByLabel('Choose FORM backup').setInputFiles({ name: 'empty.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(initialStore)) });
  await page.getByRole('button', { name: 'Restore this backup' }).click();
  await expect(page.getByRole('heading', { name: /Let’s make it personal/ })).toBeVisible();
  await page.getByRole('button', { name: 'Review previous saved data' }).click();
  await expect(page.locator('.backup-preview')).toContainText('Saved hold · 1 checked set');
  await page.getByRole('button', { name: 'Restore this backup' }).click();
  await expect(page.getByRole('heading', { name: 'Build your better.' })).toBeVisible();
  expect((await saved(page)).draft).toEqual(draft);
  expect((await saved(page)).steps['2025-01-01']).toBe(4567);
});

test('timed draft resumes in seconds and completed sets cannot be silently replaced', async ({ page }) => {
  await seed(page, { ...base, draft: { name: 'Hold practice', activeIndex: 0, exercises: [{ name: 'Plank', kind: 'timed', sets: [{ weight: 0, reps: 40, durationSec: 40, done: true }] }] } });
  await page.getByRole('region', { name: 'Unfinished workout in progress' }).getByRole('button', { name: 'Resume', exact: true }).click();
  const logger = page.getByRole('dialog', { name: 'Hold practice day' });
  await logger.getByRole('button', { name: 'Go to Plank', exact: true }).click();
  await expect(logger.getByRole('spinbutton', { name: 'Plank set 1 seconds' })).toHaveValue('40');
  await expect(logger.locator('.hold-timer-card').getByRole('button', { name: /^Log/ })).toBeDisabled();
  await logger.getByRole('button', { name: 'Swap current exercise' }).click();
  const picker = page.getByRole('dialog', { name: 'Swap Plank', exact: true });
  await picker.getByRole('textbox').fill('Push-up');
  await picker.getByRole('button', { name: 'View Push-up', exact: true }).click();
  await expect(picker.getByText('Replace your logged exercise?')).toBeVisible();
  await picker.getByRole('button', { name: 'Keep logged exercise' }).click();
  await page.keyboard.press('Escape');
  await logger.getByRole('button', { name: 'Close and save draft' }).click();
  expect((await saved(page)).draft!.exercises[0].sets[0].durationSec).toBe(40);
});

test('hold stopwatch includes background time and copies seconds consistently', async ({ page }) => {
  await seed(page, { ...base, draft: { name: 'Hold practice', warmups: [], activeIndex: 0,
    exercises: [{ name: 'Plank', kind: 'timed', sets: Array.from({ length: 3 }, () => ({ weight: 0, reps: 30, durationSec: 30, done: false })) }] } });
  await page.getByRole('region', { name: 'Unfinished workout in progress' }).getByRole('button', { name: 'Resume', exact: true }).click();
  const logger = page.getByRole('dialog', { name: 'Hold practice day' });
  await logger.locator('.hold-timer-card').getByRole('button', { name: 'Start', exact: true }).click();
  // Simulate suspension by advancing wall time without advancing interval callbacks.
  await page.evaluate(() => { const originalNow = Date.now; Date.now = () => originalNow() + 45000; });
  await expect(logger.locator('.hold-timer-clock')).toHaveText('0:45');
  await logger.locator('.hold-timer-card').getByRole('button', { name: 'Log 45s', exact: true }).click();
  await logger.getByRole('button', { name: /Copy Set 1/ }).click();
  await expect(logger.getByRole('spinbutton', { name: 'Plank set 2 seconds' })).toHaveValue('45');
  await logger.getByRole('button', { name: 'Close and save draft' }).click();
  await expect.poll(async () => (await saved(page)).draft!.exercises[0].sets[1].durationSec).toBe(45);
});

test('undoing a discarded workout preserves steps saved afterward', async ({ page }) => {
  const draft = { name: 'Keep my sets', exercises: [{ name: 'Bench press', sets: [{ weight: 40, reps: 8, done: true }] }] };
  await seed(page, { ...base, draft });
  const banner = page.getByRole('region', { name: 'Unfinished workout in progress' });
  await banner.getByRole('button', { name: 'Discard', exact: true }).click();
  await banner.getByRole('button', { name: 'Confirm discard' }).click();
  await page.getByRole('button', { name: 'Log steps', exact: true }).click();
  await page.getByRole('spinbutton', { name: 'Daily steps' }).fill('9876');
  await page.getByRole('button', { name: 'Save steps' }).click();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(banner).toContainText('Keep my sets');
  expect(Object.values((await saved(page)).steps)).toContain(9876);
  expect((await saved(page)).draft).toEqual(draft);
});

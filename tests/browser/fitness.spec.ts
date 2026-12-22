import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs/promises';
import { readPersistedStore } from '../../packages/form-core/browser-storage';

async function saved(page: Page) {
  return readPersistedStore(await page.evaluate(() => ({ mainRaw: localStorage.getItem('form.v1'), draftRaw: localStorage.getItem('form.draft.v1') })));
}
async function training(page: Page) {
  await page.locator('.mobile-nav:visible, .sidebar:visible').getByRole('button', { name: 'Training', exact: true }).click();
}

async function completeProfile(page: Page, name = 'Alex') {
  await page.getByRole('textbox', { name: 'Your name', exact: true }).fill(name);
  await page.getByRole('button', { name: 'Continue to my plan' }).click();
}
async function choosePlan(page: Page) {
  await page.goto('/');
  await completeProfile(page);
  await page.getByRole('button', { name: 'Choose my own split' }).click();
  await page.getByRole('button', { name: /^Full body · 3 days/ }).click();
  await page.getByRole('button', { name: 'Use this split & start' }).click();
  await expect(page.getByRole('heading', { name: 'Build your better.' })).toBeInViewport();
}
async function backup(page: Page) {
  await page.getByRole('button', { name: 'Backup and transfer data' }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('dialog', { name: 'Backup and transfer', exact: true }).getByRole('button', { name: 'Export all data' }).click();
  const download = await pending;
  const text = await fs.readFile((await download.path())!, 'utf8');
  await page.getByRole('button', { name: 'Close Backup and transfer' }).click();
  return text;
}
async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
}
test('guided setup, preview before starting, completed exercise insights and direct dashboard return', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await completeProfile(page);
  await page.getByRole('button', { name: 'Help me choose' }).click();
  await page.getByRole('button', { name: 'New to training' }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: '3 days per week' }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Build strength' }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Full gym' }).click();
  await page.getByRole('button', { name: 'See my recommended plan' }).click();
  await expect(page.getByText('Suggested for your routine')).toBeVisible();
  await expect(page.locator('.program-option.selected')).toContainText('Full body · 3 days');
  await page.getByRole('button', { name: 'Use this split & start' }).click();
  // Choose Monday so the assertions do not depend on the host's current weekday.
  await training(page);
  await page.getByRole('button', { name: /MON.*Full body A/ }).click();
  await page.getByRole('button', { name: 'Preview Back squat', exact: true }).click();
  const details = page.getByRole('dialog', { name: 'Back squat', exact: true });
  await expect(details.getByRole('heading', { name: 'How to do it' })).toBeVisible();
  await expect(details.locator('img')).toHaveCount(2);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('form.v1')!).draft)).toBeNull();
  await noOverflow(page); await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Start Workout', exact: true }).click();
  const logger = page.getByRole('dialog', { name: 'Full body A day' });
  await logger.getByRole('button', { name: /^All exercises/ }).click();
  await expect(logger.getByRole('heading', { name: 'Your complete session' })).toBeVisible();
  await logger.locator('.exercise-row-main').filter({ hasText: /^Back squat3 sets/ }).click();
  await logger.getByRole('spinbutton', { name: 'Back squat set 1 weight in kg' }).fill('20');
  await logger.getByRole('spinbutton', { name: 'Back squat set 1 reps' }).fill('8');
  await logger.getByRole('button', { name: 'Mark Back squat set 1 complete' }).click();
  await logger.getByRole('button', { name: 'Finish & save workout' }).click();
  await logger.getByRole('button', { name: 'Save 1 set' }).click();
  await page.getByRole('button', { name: 'Keep the good energy' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Build your better.' })).toBeInViewport();
  await page.locator('.mobile-nav:visible, .sidebar:visible').getByRole('button', { name: 'Library', exact: true }).click();
  await page.getByRole('textbox', { name: 'Search exercises' }).fill('Back squat');
  await page.getByRole('button', { name: 'View Back squat', exact: true }).click();
  await expect(page.locator('.detail-section:not(.pr-highlight-box) .insight-grid')).toContainText('160');
  await expect(page.locator('.history-table')).toContainText('20 kg');
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test('custom gallery split and unfinished workout transfer intact to another device', async ({ page, browser }) => {
  await page.goto('/'); await completeProfile(page); await page.getByRole('button', { name: 'Build a custom split' }).click();
  await page.getByRole('textbox', { name: 'Split name' }).fill('Travel strength');
  for (const day of ['Wed', 'Fri']) { await page.getByRole('button', { name: new RegExp(`^${day}`) }).click(); await page.getByRole('checkbox', { name: 'Training day' }).uncheck(); }
  await page.getByRole('button', { name: /^Mon/ }).click();
  await page.getByRole('textbox', { name: 'Session name' }).fill('My A');
  for (const name of ['Goblet squat', 'Dumbbell bench press']) {
    await page.getByRole('textbox', { name: 'Search exercises' }).fill(name);
    await page.locator('.gallery-card').filter({ hasText: name }).getByRole('button', { name: 'Add to day' }).click();
  }
  await page.getByRole('button', { name: 'Move Dumbbell bench press up' }).click();
  await noOverflow(page);
  await page.getByRole('button', { name: 'Save & use this split' }).click();
  await training(page);
  await expect(page.locator('.active-program')).toContainText('Travel strength');
  await page.getByRole('button', { name: 'Start Workout', exact: true }).click();
  const logger = page.getByRole('dialog', { name: 'My A day' });
  await logger.getByRole('button', { name: 'Go to Goblet squat', exact: true }).click();
  await logger.getByRole('spinbutton', { name: 'Goblet squat set 1 weight in kg' }).fill('18');
  await logger.getByRole('spinbutton', { name: 'Goblet squat set 1 reps' }).fill('12');
  await logger.getByRole('button', { name: 'Mark Goblet squat set 1 complete' }).click();
  await logger.getByRole('button', { name: 'Close and save draft' }).click();
  const exported = await backup(page);
  const expected = JSON.parse(exported).data;
  expect(expected.draft.exercises[0].name).toBe('Dumbbell bench press');
  const other = await browser.newContext({ viewport: { width: 393, height: 852 }, serviceWorkers: 'block' });
  const phone = await other.newPage(); await phone.goto('/');
  await phone.getByLabel('Choose FORM backup').setInputFiles({ name: 'form-backup.json', mimeType: 'application/json', buffer: Buffer.from(exported) });
  await expect(phone.getByText('Review your backup')).toBeVisible();
  await phone.getByRole('button', { name: 'Restore this backup' }).click();
  await expect(phone.getByRole('heading', { name: 'Build your better.' })).toBeVisible();
  expect(await saved(phone)).toEqual(expected);
  await training(phone);
  await phone.getByRole('button', { name: 'Resume saved workout' }).click();
  await expect(phone.getByRole('spinbutton', { name: 'Goblet squat set 1 weight in kg' })).toHaveValue('18');
  await expect(phone.getByRole('button', { name: 'Mark Goblet squat set 1 complete' })).toHaveAttribute('aria-pressed', 'true');
  await noOverflow(phone); await other.close();
  // Switching plans leaves the unfinished custom workout untouched.
  await page.getByRole('button', { name: 'Change training split', exact: true }).click();
  await page.getByRole('button', { name: 'Upper / Lower · 4 days', exact: false }).click();
  await page.getByRole('button', { name: 'Use this split', exact: true }).click();
  expect((await saved(page))!.draft).toEqual(expected.draft);
  await page.reload(); await training(page); await expect(page.locator('.active-program')).toContainText('Upper / Lower · 4 days');
});

test('unreadable saved records stay protected and invalid imports do not replace them', async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem('form.v1')) localStorage.setItem('form.v1', '{broken'); });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Your records are protected.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start today’s workout', exact: true })).toBeDisabled();
  const section = page.locator('.recovery-panel');
  await section.getByLabel('Choose FORM backup').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"version":1}') });
  await expect(section.getByRole('alert')).toContainText('invalid or unsupported');
  expect(await page.evaluate(() => localStorage.getItem('form.v1'))).toBe('{broken');
  const valid = JSON.stringify({ version: 1, sessions: [], steps: { '2026-11-07': 1234 }, draft: null });
  await section.getByLabel('Choose FORM backup').setInputFiles({ name: 'legacy.json', mimeType: 'application/json', buffer: Buffer.from(valid) });
  await section.getByRole('button', { name: 'Restore this backup' }).click();
  await expect(page.getByRole('heading', { name: 'Your records are protected.' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('form.recovery'))).toBe('{broken');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('form.v1')!).steps['2026-11-07'])).toBe(1234);
});

test('changes in another tab block stale writes', async ({ page, context }) => {
  await choosePlan(page);
  const other = await context.newPage(); await other.goto('/');
  await expect(other.getByRole('heading', { name: 'Build your better.' })).toBeVisible();
  await other.getByRole('button', { name: 'Log steps', exact: true }).click();
  await other.getByRole('spinbutton', { name: 'Daily steps' }).fill('4321');
  await other.getByRole('button', { name: 'Save steps' }).click();
  await expect(page.getByRole('heading', { name: 'Your records are protected.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start today’s workout', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Reload saved data' }).click();
  await expect(page.getByRole('heading', { name: 'Your records are protected.' })).toHaveCount(0);
  await expect(page.locator('.step-ring strong')).toHaveText('4,321');
});

test('320px layouts and dialogs stay within the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 }); await page.goto('/'); await noOverflow(page); await completeProfile(page); await noOverflow(page);
  await page.getByRole('button', { name: 'Choose my own split' }).click(); await noOverflow(page);
  await page.getByRole('button', { name: 'Arnold split · 6 days', exact: false }).click();
  await page.getByRole('button', { name: 'Use this split & start' }).click(); await noOverflow(page);
  await page.getByRole('button', { name: 'Change training split', exact: true }).click();
  await page.getByRole('button', { name: 'Build my own' }).click(); await noOverflow(page);
  await page.getByRole('textbox', { name: 'Search exercises' }).fill('Bench press');
  await page.getByRole('button', { name: 'View Bench press', exact: true }).click(); await noOverflow(page);
  await page.keyboard.press('Escape'); await expect(page.getByRole('dialog', { name: 'Training splits', exact: true })).toBeVisible();
});

test('installed shell and exercise photos reopen offline', async ({ page, context }) => {
  await choosePlan(page);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true); await page.reload();
  await expect(page.getByRole('heading', { name: 'Build your better.' })).toBeInViewport();
  await training(page);
  await page.getByRole('button', { name: /MON.*Full body A/ }).click();
  await page.getByRole('button', { name: 'Preview Back squat', exact: true }).click();
  await expect.poll(() => page.getByRole('dialog', { name: 'Back squat', exact: true }).locator('img').evaluateAll(images => images.every(image => (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
  await page.keyboard.press('Escape');
  // Settings were never opened online: their lazy chunk must be precached too.
  await page.getByRole('button', { name: 'Preferences and settings' }).click();
  await expect(page.getByRole('dialog', { name: 'Preferences & settings', exact: true })).toBeVisible();
  await context.setOffline(false);
});

test('storage failure keeps completed work exportable and does not claim it was saved', async ({ page }) => {
  await choosePlan(page);
  await training(page);
  await page.getByRole('button', { name: /MON.*Full body A/ }).click();
  await page.getByRole('button', { name: 'Start Workout', exact: true }).click();
  await page.getByRole('button', { name: 'Go to Back squat', exact: true }).click();
  const original = await page.evaluate(() => localStorage.getItem('form.v1'));
  await page.evaluate(() => { const originalSet = Storage.prototype.setItem; Storage.prototype.setItem = function(key, value) { if (key === 'form.v1') throw new DOMException('Full', 'QuotaExceededError'); return originalSet.call(this, key, value); }; });
  await page.getByRole('spinbutton', { name: 'Back squat set 1 weight in kg' }).fill('25');
  await page.getByRole('button', { name: 'Mark Back squat set 1 complete' }).click();
  await expect.poll(async () => {
    const set = (await saved(page)).draft!.exercises[0].sets[0];
    return { weight: set.weight, done: set.done };
  }).toEqual({ weight: 25, done: true });
  await page.getByRole('button', { name: 'Finish & save workout' }).click();
  await page.getByRole('button', { name: 'Save 1 set' }).click();
  await expect(page.locator('.error[role="alert"]')).toContainText('in memory');
  await expect(page.getByRole('heading', { name: 'Stronger than yesterday.' })).toHaveCount(0);
  const exported = JSON.parse(await backup(page));
  expect(exported.data.sessions).toHaveLength(1);
  expect(exported.data.sessions[0].exercises[0].sets[0].weight).toBe(25);
  expect(await page.evaluate(() => localStorage.getItem('form.v1'))).toBe(original);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Unfinished workout in progress' })).toContainText('1/15 sets completed');
  expect((await saved(page)).sessions).toHaveLength(0);
});

test('the dashboard rolls over to the next local day without a reload', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 10, 7, 23, 59, 50) });
  await choosePlan(page);
  await page.getByRole('button', { name: 'Log steps', exact: true }).click();
  await page.getByRole('spinbutton', { name: 'Daily steps' }).fill('123');
  await page.getByRole('button', { name: 'Save steps' }).click();
  await expect(page.locator('.step-ring strong')).toHaveText('123');
  await page.clock.runFor(40000);
  await expect(page.locator('.step-ring strong')).toHaveText('0');
  await page.getByRole('button', { name: 'Log steps', exact: true }).click();
  await expect(page.getByLabel('Date', { exact: true })).toHaveValue('2026-11-08');
});

test('profile details personalize suggestions and can be edited without changing workouts', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Let’s make it personal/ })).toBeVisible();
  await page.getByRole('button', { name: 'Continue to my plan' }).click();
  await expect(page.getByRole('textbox', { name: 'Your name' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Your name' }).fill('Avery');
  await page.getByLabel(/^Date of birth/).fill('2000-08-15');
  await page.getByLabel(/^Height \(cm\)/).fill('175.5');
  await page.getByLabel(/^Weight \(kg\)/).fill('72.4');
  await page.getByRole('button', { name: 'Continue to my plan' }).click();
  await expect(page.getByText('WELCOME, Avery')).toBeVisible();
  await expect(page.locator('.profile-summary')).toContainText('175.5 cm');
  await page.getByRole('button', { name: 'Help me choose' }).click();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'See my recommended plan' }).click();
  await expect(page.locator('.recommendation-context')).toContainText('Avery');
  await expect(page.locator('.recommendation-context')).toContainText('72.4 kg');
  await page.getByRole('button', { name: 'Use this split & start' }).click();
  await expect(page.getByText('Avery, your pace.', { exact: false })).toBeVisible();
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('form.v1')!));
  await page.getByRole('button', { name: 'Your profile', exact: true }).click();
  await page.getByRole('textbox', { name: 'Your name' }).fill('Avery Kumar');
  await page.getByLabel(/^Weight \(kg\)/).fill('');
  await page.getByRole('button', { name: 'Save profile' }).click();
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('form.v1')!));
  expect(after.sessions).toEqual(before.sessions); expect(after.preferences).toEqual(before.preferences);
  expect(after.profile).toEqual({ name: 'Avery Kumar', dob: '2000-08-15', heightCm: 175.5 });
  const saved = JSON.parse(await backup(page)); expect(saved.data.profile).toEqual(after.profile);
  await page.reload(); await expect(page.getByText('Avery Kumar, your pace.', { exact: false })).toBeVisible();
});

test('home gallery filters, new exercise logging and pausable workout quotes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await choosePlan(page);
  await page.locator('.mobile-nav:visible, .sidebar:visible').getByRole('button', { name: 'Library', exact: true }).click();
  await page.getByRole('button', { name: 'Home-friendly', exact: true }).click();
  await page.getByRole('textbox', { name: 'Search exercises' }).fill('Push-up');
  await expect(page.getByRole('button', { name: 'View Push-up', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'View Push-up', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Push-up', exact: true }).locator('img')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await page.getByRole('textbox', { name: 'Search exercises' }).fill('Machine chest');
  await expect(page.getByText('No exercises match.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Gym', exact: true }).click();
  await expect(page.getByRole('button', { name: 'View Machine chest press', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Change training split', exact: true }).click();
  await page.getByRole('button', { name: /^Bodyweight basics · 3 days/ }).click();
  await page.getByRole('button', { name: 'Use this split', exact: true }).click();
  await page.locator('.mobile-nav:visible, .sidebar:visible').getByRole('button', { name: 'Overview', exact: true }).click();
  await training(page);
  await page.getByRole('button', { name: /MON.*Bodyweight A/ }).click();
  await page.getByRole('button', { name: 'Start Workout', exact: true }).click();
  await expect(page.locator('.workout-encouragement')).toBeVisible();
  await page.getByRole('button', { name: 'Go to Incline push-up', exact: true }).click();
  await expect(page.locator('.encouragement-text')).toHaveText('Small efforts build a lasting habit.');
  await page.getByRole('button', { name: 'Pause motivational quotes' }).click();
  await expect(page.locator('.encouragement-text p')).toHaveCSS('opacity', '1');
  await expect(page.locator('.encouragement-text')).toHaveText(/./);
  const paused = await page.locator('.encouragement-text').textContent();
  await page.getByRole('button', { name: 'Mark Incline push-up set 1 complete' }).click();
  await expect(page.locator('.encouragement-text')).toHaveText(paused!);
  await page.getByRole('button', { name: 'Resume motivational quotes' }).click();
  await expect(page.getByRole('button', { name: 'Pause motivational quotes' })).toBeVisible();
  await expect(page.locator('.encouragement-text')).not.toHaveText(paused!);
  await expect(page.locator('.encouragement-text p')).toHaveCSS('opacity', '1');
  const resumed = await page.locator('.encouragement-text').textContent();
  // Use real time: Motion's animation frame scheduling is independent of virtual clock jumps.
  await expect(page.locator('.encouragement-text')).not.toHaveText(resumed!, { timeout: 20000 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.encouragement-text p')).toHaveCSS('opacity', '1');
  const reducedText = await page.locator('.encouragement-text').textContent();
  await page.waitForTimeout(17000);
  await expect(page.locator('.encouragement-text')).toHaveText(reducedText!);
  await page.getByRole('button', { name: 'Close and save draft' }).click();
  await expect.poll(async () => (await saved(page))!.draft!.exercises.find(e => e.name === 'Incline push-up')!.sets[0].done).toBe(true);
});

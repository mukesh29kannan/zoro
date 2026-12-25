import { test, expect } from '@playwright/test';

test('profile, steps, weight and workout dates open pickers and retain selected dates', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('form.v1', JSON.stringify({ version: 1, sessions: [{ id: 'date-session', name: 'Date check', date: '2025-01-01', exercises: [{ name: 'Bench press', sets: [{ weight: 40, reps: 8, done: true }] }] }], steps: {}, draft: null, profile: { name: 'Jordan' }, preferences: { programId: 'full-3', customPrograms: [] } }));
    // Browser-owned calendar popups are outside the page DOM; observe the open requests.
    Object.defineProperty(HTMLInputElement.prototype, 'showPicker', { configurable: true, value() { this.dataset.pickerOpened = 'true'; } });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Your profile', exact: true }).click();
  const dob = page.getByLabel(/^Date of birth/);
  await dob.click();
  await expect(dob).toHaveAttribute('data-picker-opened', 'true');
  await expect(dob).toHaveValue('');
  await dob.fill('1990-06-12');
  await page.getByRole('button', { name: 'Save profile', exact: true }).click();
  await page.getByRole('button', { name: 'Log steps', exact: true }).click();
  const stepDate = page.getByLabel('Date', { exact: true });
  await stepDate.click();
  await expect(stepDate).toHaveAttribute('data-picker-opened', 'true');
  await stepDate.fill('2025-01-02');
  await page.getByRole('spinbutton', { name: 'Daily steps' }).fill('4321');
  await page.getByRole('button', { name: 'Save steps', exact: true }).click();
  const nav = page.locator('.mobile-nav:visible, .sidebar:visible');
  await nav.getByRole('button', { name: 'Activity', exact: true }).click();
  await page.getByRole('button', { name: 'Log weight', exact: true }).click();
  const weightDate = page.getByLabel('Body weight date', { exact: true });
  await weightDate.click();
  await expect(weightDate).toHaveAttribute('data-picker-opened', 'true');
  await weightDate.fill('2025-01-03');
  await page.getByPlaceholder('Weight (kg)', { exact: true }).fill('72');
  await page.locator('.bw-form').getByRole('button', { name: 'Save', exact: true }).click();
  await nav.getByRole('button', { name: 'Training', exact: true }).click();
  const history = page.getByRole('region', { name: 'Workout history' });
  await history.locator('summary').click();
  await history.getByRole('button', { name: 'Edit / Delete', exact: true }).click();
  const sessionDate = page.getByLabel('Session date', { exact: true });
  await sessionDate.click();
  await expect(sessionDate).toHaveAttribute('data-picker-opened', 'true');
  await sessionDate.fill('2025-01-04');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('form.v1')!));
  expect(stored.profile.dob).toBe('1990-06-12');
  expect(stored.steps['2025-01-02']).toBe(4321);
  expect(stored.bodyWeightLog[0]).toEqual({ date: '2025-01-03', weightKg: 72 });
  expect(stored.sessions[0].date).toBe('2025-01-04');
});

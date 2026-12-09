import { expect, test } from '@playwright/test';

test('add, move, note, reload, delete and undo', async ({ page, isMobile }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto('/');
  await page.getByRole('button', { name: 'New idea' }).first().click();
  await page.getByRole('textbox', { name: 'Idea title' }).fill('Trip splitter');
  await page.getByRole('button', { name: 'Close' }).click();

  const research = page.getByRole('region', { name: 'Research' });
  const card = page.getByRole('region', { name: 'Backlog' }).getByRole('button', { name: /Trip splitter/ });
  if (isMobile) {
    await card.click();
    await page.getByRole('button', { name: 'Move to Research' }).click();
  } else {
    const from = (await card.boundingBox())!;
    const to = (await research.boundingBox())!;
    await page.mouse.move(from.x + 40, from.y + 20);
    await page.mouse.down();
    await page.mouse.move(to.x + 100, to.y + 110, { steps: 12 });
    await page.mouse.up();
    await research.getByRole('button', { name: /Trip splitter/ }).click();
  }
  await page.getByRole('textbox', { name: 'New note' }).fill('Splitwise has no offline mode');
  await page.getByRole('textbox', { name: 'New note' }).press('Control+Enter');
  await page.getByRole('textbox', { name: 'Tags (comma separated)' }).pressSequentially('finance, web');
  await page.keyboard.press('Escape');

  await page.reload();
  const moved = research.getByRole('button', { name: /Trip splitter/ });
  await expect(moved).toContainText('1 note');
  await expect(moved).toContainText('finance');

  await page.getByRole('searchbox', { name: 'Search' }).fill('offline mode');
  await expect(moved).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search' }).fill('nothing like this');
  await expect(moved).toBeHidden();
  await page.getByRole('searchbox', { name: 'Search' }).fill('');

  await moved.click();
  await page.getByRole('button', { name: 'Delete idea' }).click();
  await expect(moved).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(moved).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

// Screenshots for a visual check.
for (const scheme of ['light', 'dark'] as const) {
  test(`screenshots ${scheme}`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('/');
    await page.getByRole('button', { name: 'Load examples' }).click();
    await page.screenshot({ path: `test-results-shots/${info.project.name}-${scheme}-board.png` });
    await page.getByRole('button', { name: /Expense splitter/ }).click();
    await page.screenshot({ path: `test-results-shots/${info.project.name}-${scheme}-drawer.png` });
  });
}

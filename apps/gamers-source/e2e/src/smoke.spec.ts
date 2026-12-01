import { expect, test } from '@playwright/test';

// Smoke for the app shell (apps/gamers-source/core): the page loads and Angular bootstraps.

test('serves the page and mounts the app', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle("Gamer's Source");
  await expect(page.locator('gs-root')).toBeVisible();
});

import { expect, test } from '@playwright/test';

test.describe('Phase 1.1: Mobile Light/Dark Theme Consistency (360px)', () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test('toggles light and dark themes cleanly without dark background mismatch and persists across reload', async ({
    page
  }) => {
    const routes = [
      '/',
      '/images/',
      '/settings/',
      '/privacy/',
      '/tools/json-formatter/',
      '/tools/qr-generator/',
      '/tools/word-counter/'
    ];

    await page.goto('/');
    // Default theme is dark
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Toggle to light mode
    await page.getByTestId('theme-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    for (const r of routes) {
      await page.goto(r);
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

      const colors = await page.evaluate(() => {
        const htmlBg = getComputedStyle(document.documentElement).backgroundColor;
        const bodyBg = getComputedStyle(document.body).backgroundColor;
        const orbEl = document.querySelector('.ghostkit-3d-bg');
        const orbBg = orbEl ? getComputedStyle(orbEl).backgroundColor : '';
        const bodyColor = getComputedStyle(document.body).color;
        return { htmlBg, bodyBg, orbBg, bodyColor };
      });

      expect(colors.htmlBg).toBe('rgb(238, 242, 247)');
      expect(colors.bodyBg).toBe('rgb(238, 242, 247)');
      expect(colors.orbBg).toBe('rgb(238, 242, 247)');
      expect(colors.bodyColor).toBe('rgb(15, 23, 42)');
    }

    // Reload and verify pre-paint theme-boot.js keeps light mode
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    const persistedBg = await page.evaluate(
      () => getComputedStyle(document.body).backgroundColor
    );
    expect(persistedBg).toBe('rgb(238, 242, 247)');

    // Toggle back to dark
    await page.getByTestId('theme-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const darkBg = await page.evaluate(
      () => getComputedStyle(document.body).backgroundColor
    );
    expect(darkBg).toBe('rgb(6, 7, 13)');
  });
});

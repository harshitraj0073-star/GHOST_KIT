import { expect, test } from '@playwright/test';

test('offline silence: zero external network requests on load', async ({ page }) => {
  const externalRequests: string[] = [];

  page.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith('http://127.0.0.1') && !url.startsWith('http://localhost') && !url.startsWith('data:') && !url.startsWith('blob:')) {
      externalRequests.push(url);
    }
  });

  await page.goto('/');
  await page.waitForLoadState('networkidle');

  expect(externalRequests).toEqual([]);
});

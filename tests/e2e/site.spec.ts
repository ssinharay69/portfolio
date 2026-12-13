import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('public site', () => {
  test('homepage renders the name, sections and terminal without errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

    const res = await page.goto('/');
    expect(res?.status()).toBe(200);
    await expect(page.locator('h1.name')).toBeVisible();
    await expect(page.locator('#know-more')).toBeVisible();
    await expect(page.locator('.shell')).toBeVisible(); // the terminal replaces the no-JS list once hydrated
    expect(errors).toEqual([]);
  });

  test('page has a title, description and a link-preview image', async ({ page, request }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/.+/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.+/);
    const og = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(og).toBeTruthy();
    const img = await request.get(new URL(og!).pathname + new URL(og!).search);
    expect(img.status()).toBe(200);
    expect(img.headers()['content-type']).toBe('image/png');
  });

  test('projects page lists projects', async ({ page }) => {
    await page.goto('/projects');
    await expect(page.locator('h1.page-title')).toHaveText('projects');
  });

  test('unknown pages get the 404 page', async ({ page }) => {
    const res = await page.goto('/this-page-does-not-exist');
    expect(res?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('No manual entry for this page');
  });

  test('robots.txt keeps crawlers out of the admin', async ({ request }) => {
    const res = await request.get('/robots.txt');
    expect(await res.text()).toContain('Disallow: /admin');
  });

  test('nothing is wider than the screen', async ({ page }) => {
    for (const path of ['/', '/projects']) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });
});

test.describe('accessibility', () => {
  for (const path of ['/', '/projects', '/nope-404']) {
    test(`no serious axe violations on ${path}`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const { violations } = await new AxeBuilder({ page }).analyze();
      const bad = violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => `${v.id}: ${v.nodes.length} × ${v.nodes[0]?.target.join(' ')}`);
      expect(bad).toEqual([]);
    });
  }
});

test.describe('light theme', () => {
  test('the switch flips the theme and remembers it', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: /switch to light theme/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });

  test('follows the device setting when nothing is saved', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });

  for (const path of ['/', '/projects']) {
    test(`no serious axe violations in light theme on ${path}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: 'light' });
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const { violations } = await new AxeBuilder({ page }).analyze();
      const bad = violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => `${v.id}: ${v.nodes.length} × ${v.nodes[0]?.target.join(' ')}`);
      expect(bad).toEqual([]);
    });
  }
});

test.describe('fallbacks', () => {
  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('content and contact links still render', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('h1.name')).toBeVisible();
      await expect(page.locator('.shell-static a[href^="mailto:"]')).toBeVisible();
    });
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('page renders without errors', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto('/');
      await expect(page.locator('h1.name')).toBeVisible();
      expect(errors).toEqual([]);
    });
  });
});

test.describe('admin', () => {
  test('signed-out visitors are sent to sign-in', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/admin\/sign-in/);
  });

  test('admin APIs refuse signed-out requests', async ({ request }) => {
    const res = await request.get('/api/spotify/connect', { maxRedirects: 0 });
    expect(res.status()).not.toBe(200);
  });
});

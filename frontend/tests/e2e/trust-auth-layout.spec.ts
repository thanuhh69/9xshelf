import { expect, test } from '@playwright/test';
import path from 'path';

const ARTIFACT_DIR = process.env.SCREENSHOT_DIR || path.resolve('./test-results/screenshots');

const WIDTHS = [
  { width: 360, height: 800, label: '360' },
  { width: 768, height: 1024, label: '768' },
  { width: 1366, height: 768, label: '1366' },
  { width: 1920, height: 1080, label: '1920' },
];

test.describe('9X Shelf — Auth Hardening, Sunlit Hero, Wooden 3D Shelf & Trust Sections', () => {
  test('Backend strictly rejects dev bypass tokens (401)', async ({ request }) => {
    const devHeaders = { Authorization: 'Bearer dev:dev-admin-uid:admin@quantum9x.com:Admin' };
    const meRes = await request.get('http://127.0.0.1:8000/api/v1/users/me', { headers: devHeaders });
    expect(meRes.status()).toBe(401);

    const adminRes = await request.get('http://127.0.0.1:8000/api/v1/admin/analytics', {
      headers: devHeaders,
    });
    expect(adminRes.status()).toBe(401);
  });

  for (const vp of WIDTHS) {
    test(`Viewport ${vp.width}x${vp.height}: Hero background, next section peeking, 3D hint, centered login, hidden /admin`, async ({
      page,
    }) => {
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });
      page.on('pageerror', (err) => pageErrors.push(err.message));

      await page.setViewportSize({ width: vp.width, height: vp.height });

      // 1. Homepage
      await page.goto('/', { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: /skip intro/i }).click({ timeout: 1500 }).catch(() => {});
      await expect(page.getByRole('status', { name: /Opening 9X Shelf/i })).toBeHidden({
        timeout: 3000,
      });
      await page.waitForTimeout(500);

      // Verify zero horizontal overflow
      const homeOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(homeOverflow, `Overflow on Home at ${vp.width}px`).toBe(false);

      // Verify sunlit library background image loaded cleanly
      const heroImgLoaded = await page.evaluate(() => {
        const img = document.querySelector('img[src="/hero-library-bg.webp"]') as HTMLImageElement | null;
        return Boolean(img && img.complete && img.naturalWidth > 0);
      });
      expect(heroImgLoaded).toBe(true);

      // Verify zero links to /admin anywhere on the homepage
      const adminLinks = await page.locator('a[href="/admin"]').count();
      expect(adminLinks).toBe(0);

      // Verify Desktop shows "Drag to rotate, click to preview" (never Swipe/Tap on desktop)
      await expect(page.getByText('Drag to rotate, click to preview')).toBeVisible();

      // Verify "How It Works" next section is partly visible on the first desktop screen
      const howHeading = page.getByRole('heading', { name: /How It Works/i });
      await expect(howHeading).toBeVisible();
      if (vp.width >= 1366) {
        const howBox = await howHeading.boundingBox();
        expect(howBox).toBeTruthy();
        expect(howBox!.y).toBeLessThan(vp.height);
      }

      await page.screenshot({
        path: path.join(ARTIFACT_DIR, `trust-${vp.label}-home.png`),
        fullPage: false,
      });

      // Verify Look Inside the Book & Footer essentials
      await expect(page.getByRole('heading', { name: /Look Inside the Book/i })).toBeVisible();
      await expect(page.getByRole('link', { name: /support@quantum9x\.com/i })).toBeVisible();
      await expect(page.getByRole('link', { name: /Refund Policy/i })).toBeVisible();
      await expect(page.getByRole('link', { name: /Privacy Policy/i })).toBeVisible();
      await expect(page.getByRole('link', { name: /Terms of Service/i })).toBeVisible();

      // 2. Customer Login (/login) — centered, no dev mode, no mention of admin
      await page.goto('/login', { waitUntil: 'networkidle' });
      await page.waitForTimeout(300);
      const loginOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(loginOverflow).toBe(false);

      await expect(page.getByText(/Dev Local Auth Mode/i)).toHaveCount(0);
      await expect(page.getByText(/Local Dev Mode/i)).toHaveCount(0);
      await expect(page.getByRole('button', { name: /Student Login/i })).toHaveCount(0);
      await expect(page.getByRole('button', { name: /Admin Login/i })).toHaveCount(0);
      await expect(page.getByText(/\badmin\b/i)).toHaveCount(0);
      const googleBtn = page.getByRole('button', { name: /Continue with Google/i });
      await expect(googleBtn).toBeVisible();
      const googleIconBox = await googleBtn.locator('svg').boundingBox();
      expect(googleIconBox).toBeTruthy();
      expect(googleIconBox!.width).toBeLessThanOrEqual(24);
      expect(googleIconBox!.height).toBeLessThanOrEqual(24);

      if (vp.width === 1366 || vp.width === 360) {
        await page.screenshot({
          path: path.join(ARTIFACT_DIR, `trust-${vp.label}-login.png`),
          fullPage: false,
        });
      }

      // 3. Hidden Admin Sign-In (/admin) — separate sign-in, no signup link
      await page.goto('/admin', { waitUntil: 'networkidle' });
      await page.waitForTimeout(300);
      const adminOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(adminOverflow).toBe(false);

      await expect(page.getByRole('heading', { name: /Admin Sign In/i })).toBeVisible();
      await expect(page.getByRole('link', { name: /Create an account/i })).toHaveCount(0);
      if (vp.width === 1366) {
        await page.screenshot({
          path: path.join(ARTIFACT_DIR, 'trust-1366-admin-signin.png'),
          fullPage: false,
        });
      }

      expect(pageErrors, `Page errors at ${vp.width}px: ${pageErrors.join('\n')}`).toEqual([]);
      expect(consoleErrors, `Console errors at ${vp.width}px: ${consoleErrors.join('\n')}`).toEqual([]);
    });
  }
});

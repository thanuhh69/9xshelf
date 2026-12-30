import { expect, test } from '@playwright/test';
import path from 'path';

const ARTIFACT_DIR = process.env.SCREENSHOT_DIR || path.resolve('./test-results/screenshots');

const WIDTHS = [
  { width: 360, height: 800, label: '360' },
  { width: 390, height: 844, label: '390' },
  { width: 768, height: 1024, label: '768' },
  { width: 1366, height: 768, label: '1366' },
  { width: 1920, height: 1080, label: '1920' },
];

test.describe('9X Shelf Light Full-Screen Redesign — 5-Viewport Matrix', () => {
  for (const vp of WIDTHS) {
    test(`Viewport ${vp.width}x${vp.height}: Light palette, zero overflow, responsive 3D layout`, async ({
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
      await page.waitForTimeout(450);

      // Confirm Warm Ivory light background (#FFFDF8 -> rgb(255, 253, 248))
      const bodyBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      expect(bodyBg).toBe('rgb(255, 253, 248)');

      // Zero horizontal scrolling
      const homeOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(homeOverflow, `Horizontal overflow on Home at ${vp.width}px`).toBe(false);

      const heroHeadline = page.getByRole('heading', { name: /A Better Shelf\./i });
      const hero3d = page.getByLabel(/Interactive 3D showcase of 9X Shelf/i);
      await expect(heroHeadline).toBeVisible();
      await expect(hero3d).toBeVisible();

      const hBox = await heroHeadline.boundingBox();
      const sBox = await hero3d.boundingBox();
      expect(hBox && sBox).toBeTruthy();

      if (vp.width < 1024) {
        // Mobile & tablet portrait: 3D books sit ABOVE hero text
        expect(sBox!.y).toBeLessThan(hBox!.y);
      } else {
        // Desktop: Text LEFT, large 3D books RIGHT
        expect(hBox!.x).toBeLessThan(sBox!.x);
      }

      if (vp.width < 768) {
        await expect(page.getByRole('navigation', { name: /Mobile bottom navigation/i })).toBeVisible();
      }

      await page.screenshot({
        path: path.join(ARTIFACT_DIR, `light-${vp.label}-home.png`),
        fullPage: false,
      });

      // 2. Explore page (sidebar on desktop, bottom sheet on mobile)
      await page.goto('/books', { waitUntil: 'networkidle' });
      await page.waitForTimeout(300);
      const exploreOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(exploreOverflow, `Horizontal overflow on Explore at ${vp.width}px`).toBe(false);

      if (vp.width < 1024) {
        const filtersBtn = page.getByRole('button', { name: /^Filters/i });
        await expect(filtersBtn).toBeVisible();
        if (vp.width === 390) {
          await filtersBtn.click();
          await expect(page.getByRole('dialog', { name: /Filter and sort books/i })).toBeVisible();
          await page.waitForTimeout(300);
          await page.screenshot({
            path: path.join(ARTIFACT_DIR, 'light-390-explore-sheet.png'),
            fullPage: false,
          });
          await page.getByRole('button', { name: /Close filters/i }).click();
        }
      } else {
        await expect(page.getByText(/Filters & Sort/i).first()).toBeVisible();
        if (vp.width === 1366) {
          await page.screenshot({
            path: path.join(ARTIFACT_DIR, 'light-1366-explore.png'),
            fullPage: false,
          });
        }
      }

      // 3. Book Details + Concept Preview
      await page.goto('/books/python-programming-zero-to-project-builder?preview=1', {
        waitUntil: 'networkidle',
      });
      await page.waitForTimeout(550);
      const detailOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(detailOverflow, `Horizontal overflow on Book Detail at ${vp.width}px`).toBe(false);

      if (vp.width === 390 || vp.width === 1920) {
        await page.screenshot({
          path: path.join(ARTIFACT_DIR, `light-${vp.label}-book-detail.png`),
          fullPage: false,
        });
      }

      // 4. Login page (with daylight 3D book)
      await page.goto('/login', { waitUntil: 'networkidle' });
      await page.waitForTimeout(350);
      const loginOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(loginOverflow, `Horizontal overflow on Login at ${vp.width}px`).toBe(false);

      expect(pageErrors, `Page errors at ${vp.width}px: ${pageErrors.join('\n')}`).toEqual([]);
      expect(consoleErrors, `Console errors at ${vp.width}px: ${consoleErrors.join('\n')}`).toEqual([]);
    });
  }
});

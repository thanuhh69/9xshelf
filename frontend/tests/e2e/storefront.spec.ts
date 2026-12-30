import { expect, test } from '@playwright/test';
import path from 'path';

const ARTIFACT_DIR = process.env.SCREENSHOT_DIR || path.resolve('./test-results/screenshots');

test.describe('9X Shelf — Phase 2 Storefront Desktop & Mobile Verification', () => {
  test('Backend health API responds with ok status', async ({ request }) => {
    const res = await request.get('http://127.0.0.1:8000/api/v1/health');
    expect(res.ok()).toBeTruthy();
    const json = await res.json();
    expect(json.status).toBe('ok');
    expect(json.brand).toBe('9X Shelf by Quantum9X');
  });

  test('Desktop (1440x900): Homepage, 3D Hero, Search Shelf, Explore, Book Details & Concept Preview', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/', { waitUntil: 'networkidle' });

    // Wait for first-visit loading screen to clear (<1.5s) or click Skip intro
    const skipBtn = page.getByRole('button', { name: /skip intro/i });
    await skipBtn.click({ timeout: 1500 }).catch(() => {});
    await expect(page.getByRole('status', { name: /Opening 9X Shelf/i })).toBeHidden({
      timeout: 3000,
    });
    await page.waitForTimeout(400);

    // Verify Hero copy and zero horizontal overflow
    await expect(page.getByRole('heading', { name: /A Better Shelf\./i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Explore Books/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Discover Your Next Read/i })).toBeVisible();

    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(desktopOverflow).toBe(false);

    // Confirm Bestselling Books is strictly hidden (zero real sales)
    await expect(page.getByRole('heading', { name: /Bestselling Books/i })).toHaveCount(0);

    // Screenshot 1: Desktop Hero
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'desktop-home-hero.png'),
      fullPage: false,
    });

    // Scroll cleanly to Featured Launch Edition card and capture
    await page.evaluate(() => window.scrollTo(0, 820));
    await page.waitForTimeout(450);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'desktop-home-featured.png'),
      fullPage: false,
    });

    // Scroll back to top and open 3D Search Shelf overlay
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);
    await page.getByRole('button', { name: /Search books on 9X Shelf/i }).click();
    const searchInput = page.getByRole('searchbox', { name: /Search books/i });
    await expect(searchInput).toBeVisible();
    await searchInput.fill('Python');
    await page.waitForTimeout(350);
    await expect(page.getByText(/Python Programming: Zero to Project Builder/i).first()).toBeVisible();
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'desktop-search-shelf.png'),
      fullPage: false,
    });
    await page.keyboard.press('Escape');

    // Navigate to Explore (/books)
    await page.goto('/books', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /Explore Digital Editions/i })).toBeVisible();
    await expect(page.getByText(/Python Programming: Zero to Project Builder/i).first()).toBeVisible();
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'desktop-explore.png'),
      fullPage: false,
    });

    // Verify empty filter state works cleanly
    const exploreSearch = page.getByRole('searchbox', { name: /Search books by title/i });
    await exploreSearch.fill('nonexistent-xyz-book');
    await expect(page.getByRole('heading', { name: /No matching books found/i })).toBeVisible();
    await page.getByRole('button', { name: /Reset All Filters/i }).click();
    await expect(page.getByText(/Python Programming: Zero to Project Builder/i).first()).toBeVisible();

    // Navigate to Book Details + Concept Preview
    await page.goto('/books/python-programming-zero-to-project-builder?preview=1', {
      waitUntil: 'networkidle',
    });
    await page.waitForTimeout(700);
    await expect(
      page.getByRole('heading', { name: /Python Programming: Zero to Project Builder/i }),
    ).toBeVisible();
    await expect(page.getByText(/No verified reviews yet/i)).toBeVisible();
    await expect(page.getByRole('heading', { name: /Related Books/i })).toHaveCount(0);

    // Screenshot 4: Desktop Book Details + 3D Book
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'desktop-book-detail.png'),
      fullPage: false,
    });

    // Inspect Concept Preview tabs: Concepts -> TOC -> Sample Pages + Page Turn
    const conceptHeading = page.getByRole('heading', { name: /Look Inside Before You Buy/i });
    await conceptHeading.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await expect(page.getByRole('tab', { name: /What You Will Learn \(8\)/i })).toBeVisible();
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'desktop-concept-preview.png'),
      fullPage: false,
    });

    await page.getByRole('tab', { name: /Table of Contents \(10\)/i }).click();
    await expect(page.getByText(/Setting Up Your Python Engineering Workspace/i)).toBeVisible();

    await page.getByRole('tab', { name: /Sample Pages \(4\)/i }).click();
    await expect(page.getByText(/Why Most Beginners Stall After Syntax/i)).toBeVisible();
    await page.getByRole('button', { name: /Next sample page/i }).click();
    await page.waitForTimeout(450);
    await expect(page.getByText(/Dictionaries as Fast Lookup Indexes/i)).toBeVisible();
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'desktop-sample-page.png'),
      fullPage: false,
    });

    // Test Flat View toggle
    await page.getByRole('button', { name: /Switch to Flat View/i }).click();
    await expect(page.getByRole('button', { name: /Flat View Active/i })).toBeVisible();

    // Test public legal & 404 routes
    await page.goto('/about', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /A Focused Digital Bookstore/i })).toBeVisible();
    await page.goto('/privacy-policy', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /Privacy Policy/i })).toBeVisible();
    await page.goto('/some-missing-page', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /This Shelf Is Empty\./i })).toBeVisible();

    expect(pageErrors, `Uncaught page errors: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('Mobile (390x844): Responsive layout, zero overflow, Hero & Book Concept Preview', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'networkidle' });

    const skipBtn = page.getByRole('button', { name: /skip intro/i });
    await skipBtn.click({ timeout: 1500 }).catch(() => {});
    await expect(page.getByRole('status', { name: /Opening 9X Shelf/i })).toBeHidden({
      timeout: 3000,
    });
    await page.waitForTimeout(400);

    const homeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(homeOverflow).toBe(false);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'mobile-home-hero.png'),
      fullPage: false,
    });

    await page.goto('/books', { waitUntil: 'networkidle' });
    await page.waitForTimeout(350);
    const exploreOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(exploreOverflow).toBe(false);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'mobile-explore.png'),
      fullPage: false,
    });

    await page.goto('/books/python-programming-zero-to-project-builder?preview=1', {
      waitUntil: 'networkidle',
    });
    await page.waitForTimeout(600);
    const detailOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(detailOverflow).toBe(false);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'mobile-book-detail.png'),
      fullPage: false,
    });

    const conceptHeading = page.getByRole('heading', { name: /Look Inside Before You Buy/i });
    await conceptHeading.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'mobile-concept-preview.png'),
      fullPage: false,
    });

    expect(consoleErrors, `Mobile console errors: ${consoleErrors.join('\n')}`).toEqual([]);
  });
});

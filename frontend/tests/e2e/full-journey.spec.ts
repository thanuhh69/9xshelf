import { expect, test } from '@playwright/test';
import path from 'path';

const ARTIFACT_DIR = process.env.SCREENSHOT_DIR || path.resolve('./test-results/screenshots');

test.describe('9X Shelf — Full End-to-End Purchase-to-Library-to-Reader Journey', () => {
  test('Complete Customer & Admin UPI workflow against live FastAPI backend', async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Start on Book Details (loaded from live FastAPI /api/v1/books)
    await page.goto('/books/python-programming-zero-to-project-builder', {
      waitUntil: 'networkidle',
    });
    await page.getByRole('button', { name: /skip intro/i }).click({ timeout: 1500 }).catch(() => {});
    await expect(
      page.getByRole('heading', { name: /Python Programming: Zero to Project Builder/i }),
    ).toBeVisible();

    // 2. Click Buy Now logged out -> redirects to /login?next=...
    await page.getByRole('button', { name: /Buy Now — ₹149/i }).click();
    await expect(page).toHaveURL(/\/login\?next=/);

    // 3. Sign in as unique local dev student so test is repeatable cleanly
    const uniqueSuffix = Date.now().toString().slice(-6);
    await page.getByLabel(/Email Address/i).fill(`student${uniqueSuffix}@college.edu`);
    await page.getByLabel(/Password/i).fill('StrongPass123!');
    await page.getByRole('button', { name: /Sign In with Email/i }).click();

    // Returned cleanly to book page after login
    await expect(page).toHaveURL(/\/books\/python-programming-zero-to-project-builder/);
    await page.waitForTimeout(400);

    // 4. Click Buy Now -> creates server-side order and navigates to /checkout/:orderId
    await page.getByRole('button', { name: /Buy Now — ₹149/i }).click();
    await expect(page).toHaveURL(/\/checkout\/[0-9a-f-]+/i);
    await expect(page.getByText(/Direct UPI Checkout/i)).toBeVisible();
    await expect(page.getByText(/quantum9x@upi/i)).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'desktop-checkout-upi.png'),
      fullPage: false,
    });

    // 5. Submit unique UTR reference
    const utr = `9XS${uniqueSuffix}8821`;
    await page.getByLabel(/UTR \/ UPI Reference Number/i).fill(utr);
    await page.getByRole('button', { name: /Submit Payment for Verification/i }).click();
    await expect(
      page.getByText(
        /Your payment details have been submitted\. Our team will verify the transaction\. Your book will be added to your library after successful verification\./i,
      ),
    ).toBeVisible();

    // 6. Sign out & Sign in as Provisioned Admin
    await page.getByRole('button', { name: /Sign Out/i }).click();
    await page.goto('/login', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Admin Login/i }).click();
    await expect(page).toHaveURL(/\/admin/);
    await expect(page.getByRole('heading', { name: /9X Shelf Operations/i })).toBeVisible();

    // 7. Navigate to UPI Payments tab and approve the submitted UTR with confirmation modal
    await page.getByRole('button', { name: /UPI Payments/i }).click();
    const paymentRow = page.locator('tr', { hasText: utr });
    await expect(paymentRow).toBeVisible();
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'desktop-admin-payments.png'),
      fullPage: false,
    });

    await paymentRow.getByRole('button', { name: /Approve/i }).click();
    await expect(page.getByRole('heading', { name: /Confirm Manual UPI Approval/i })).toBeVisible();
    await page.getByRole('button', { name: /Confirm & Unlock Book/i }).click();
    await expect(paymentRow.getByText('APPROVED')).toBeVisible();

    // 8. Sign out & sign back in as the same student
    await page.getByRole('button', { name: /Sign Out/i }).click();
    await page.goto('/login', { waitUntil: 'networkidle' });
    await page.getByLabel(/Email Address/i).fill(`student${uniqueSuffix}@college.edu`);
    await page.getByLabel(/Password/i).fill('StrongPass123!');
    await page.getByRole('button', { name: /Sign In with Email/i }).click();

    // 9. Visit My Library (3D Bookshelf) and verify approved book is unlocked
    await page.goto('/dashboard/library', { waitUntil: 'networkidle' });
    await page.waitForTimeout(700);
    await expect(
      page.getByRole('heading', { name: /Python Programming: Zero to Project Builder/i }),
    ).toBeVisible();
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'desktop-library-3d.png'),
      fullPage: false,
    });

    // 10. Open Integrated PDF.js Reader, verify page renders, navigate to Page 2, bookmark it
    await page.getByRole('link', { name: /Read Now/i }).click();
    await expect(page).toHaveURL(/\/reader\/[0-9a-f-]+/i);
    await expect(page.getByText(/1 \/ 5/)).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(450);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'desktop-pdf-reader.png'),
      fullPage: false,
    });

    await page.getByRole('button', { name: /Next page/i }).click();
    await expect(page.getByText(/2 \/ 5/)).toBeVisible();

    // Open Bookmarks panel & add a bookmark
    await page.getByRole('button', { name: /Bookmarks/i }).click();
    await page.getByPlaceholder(/Label page 2/i).fill('Control Flow Notes');
    await page.locator('aside button').first().click();
    await expect(page.getByText(/Control Flow Notes/i)).toBeVisible();

    expect(pageErrors, `Uncaught page errors: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join('\n')}`).toEqual([]);
  });
});

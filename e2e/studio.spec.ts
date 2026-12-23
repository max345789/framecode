import { expect, test } from '@playwright/test';

test.describe('Framecode studio', () => {
  test('renders default scene, switches aspect to 4:5, and switches templates', async ({ page }) => {
    await page.goto('/');

    const canvas = page.locator('canvas.preview-canvas');
    await expect(canvas).toBeVisible();

    // Verify canvas has non-empty rendered pixels.
    const hasPixels = await page.evaluate(() => {
      const c = document.querySelector('canvas.preview-canvas') as HTMLCanvasElement | null;
      if (!c) return false;
      const ctx = c.getContext('2d');
      if (!ctx) return false;
      const data = ctx.getImageData(0, 0, Math.min(20, c.width), Math.min(20, c.height)).data;
      return data.some((v, idx) => idx % 4 !== 3 && v > 0);
    });
    expect(hasPixels).toBe(true);

    // Switch aspect ratio to 4:5.
    await page.getByRole('button', { name: '4:5' }).click();
    await expect(page.getByText('1080 × 1350')).toBeVisible();

    // Open Templates modal, search, and load another template.
    await page.getByRole('button', { name: 'Templates' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByLabel('Search templates').fill('Tidal');
    await page.getByRole('button', { name: /Tidal/i }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.getByLabel('Project title')).toHaveValue('Tidal');

    // Open Projects modal and create a new project.
    await page.getByRole('button', { name: 'Projects' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: /New project/i }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.getByLabel('Project title')).toHaveValue('Untitled scene');
    // Open Command Palette via Ctrl/Cmd+K and trigger Remix.
    await page.keyboard.press('ControlOrMeta+k');
    await expect(page.getByLabel('Command palette search')).toBeVisible();
    await page.getByLabel('Command palette search').fill('Remix');
    await page.getByRole('option', { name: /Remix palette/i }).click();
    await expect(page.getByRole('status')).toContainText('Remixed');
  });

  test('supports clean embed=1 playback mode', async ({ page }) => {
    await page.goto('/?embed=1');
    await expect(page.locator('canvas.preview-canvas')).toBeVisible();
    await expect(page.locator('.editor-card')).toHaveCount(0);
    await expect(page.locator('.topbar')).toHaveCount(0);
  });

  test('shows Acorn syntax error line/col, jumps on click, and warns on Math.random()', async ({ page }) => {
    await page.goto('/');

    // Replace editor content with a syntax error on line 2.
    const editor = page.locator('.cm-content');
    await editor.click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('Backspace');
    await page.keyboard.insertText('function render(ctx, w, h, t, env) {\n  const broken = ;\n}');

    const errorBanner = page.getByRole('alert');
    await expect(errorBanner).toBeVisible({ timeout: 5000 });
    await expect(errorBanner).toContainText('line 2');

    // Click error banner to jump to line 2.
    await errorBanner.click();
    await expect(page.locator('.editor-foot-right')).toContainText('Ln 2,');

    // Now write valid code that uses Math.random() to trigger determinism warning.
    await editor.click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('Backspace');
    await page.keyboard.insertText('function render(ctx, w, h, t, env) {\n  const r = Math.random();\n  ctx.fillRect(0, 0, w, h);\n}');
    await expect(page.locator('.editor-warning')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('.editor-warning')).toContainText('Determinism warning');
  });

  test('exports a real video file via Export modal', async ({ page }) => {
    await page.goto('/');

    // Shorten duration to 1s for fast E2E export.
    const durationInput = page.getByLabel('Scene duration in seconds');
    await durationInput.click();
    await durationInput.fill('1');
    await durationInput.press('Enter');

    await page.getByRole('button', { name: /Export video/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();

    // Select Compact resolution + Draft quality for fast CI export.
    await page.getByRole('radio', { name: /0\.67×/i }).click();
    await page.getByRole('radio', { name: /Draft/i }).click();

    const renderBtn = page.getByRole('button', { name: /Render \d+ frames/i });
    await expect(renderBtn).toBeEnabled({ timeout: 5000 });
    await renderBtn.click();

    // Wait for export completion.
    await expect(page.getByText('Your video is ready')).toBeVisible({ timeout: 30_000 });
    const downloadLink = page.getByRole('link', { name: /Download video/i });
    await expect(downloadLink).toHaveAttribute('href', /^blob:/);
  });
});

import { test, expect } from '@playwright/test';

test('chapter art on the Pages path, keyboard combat, gear, reload and restart', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await page.goto('./');
  for (const id of [2, 3, 1]) {
    const chapter = page.locator('button[data-chapter="' + id + '"]');
    await chapter.click();
    await expect(chapter).toHaveAttribute('aria-pressed', 'true');
    const src = await chapter.locator('img').evaluate((image: HTMLImageElement) => image.src);
    await expect(page.locator('#overlay')).toHaveCSS('background-image', new RegExp(src));
    await chapter.locator('img').evaluate((image: HTMLImageElement) => image.decode());
  }
  await page.locator('#start').click();
  await expect(page.locator('#game')).toBeFocused();
  // Two chi waves reach the first swordsman from the entrance.
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => !!document.querySelector('#game:focus'));
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
  await page.keyboard.press('KeyE');
  await expect(page.locator('#toast')).toContainText('Riversteel Jian');
  await page.keyboard.press('KeyC');
  await page.locator('[data-equip="river-jian"]').click();
  await expect(page.locator('[data-equip="river-jian"]')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.locator('#game')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('body')).toHaveAttribute('data-state', 'paused');
  await page.reload();
  await expect(page.locator('#start')).toHaveText('Continue journey');
  await page.locator('#start').click();
  await page.keyboard.press('KeyC');
  await expect(page.locator('[data-equip="river-jian"]')).toBeDisabled();
  await page.keyboard.press('KeyC');
  await page.locator('#restart').click();
  await page.locator('#confirm button[value="cancel"]').click();
  await expect(page.locator('#game')).toBeFocused();
  await page.locator('#restart').click();
  await page.locator('#confirm button[value="fresh"]').click();
  await expect(page.locator('#game')).toBeFocused();
  await page.keyboard.press('KeyC');
  await expect(page.locator('#character-dialog')).toBeVisible();
  await expect(page.locator('[data-equip="river-jian"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test.describe('touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('a vow survives reload and chapter previews, and touch actions work in landscape', async ({
    page,
  }) => {
    await page.goto('./');
    await page.locator('button[data-chapter="3"]').tap();
    await page.locator('#start').tap();
    await page.locator('button[data-vow="heron"]').tap();
    await page.locator('#character').tap();
    await expect(page.locator('.journey-record')).toContainText('Storm Herons');
    await page.locator('#close-character').tap();
    await page.reload();
    await page.locator('button[data-chapter="1"]').tap();
    await page.locator('#start').tap();
    await page.locator('#confirm button[value="cancel"]').tap();
    await page.locator('button[data-chapter="3"]').tap();
    await page.locator('#start').tap();
    await expect(page.locator('body')).toHaveAttribute('data-state', 'playing');
    await page.setViewportSize({ width: 844, height: 390 });
    for (const button of await page.locator('[data-key]').all()) {
      await expect(button).toBeInViewport({ ratio: 1 });
    }
    const shot = page.locator('[data-key="KeyE"]');
    await shot.tap();
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
    await shot.tap();
    await page.locator('[data-key="ShiftLeft"]').tap();
    await page.locator('#character').tap();
    await expect(page.locator('.journey-record')).toContainText('Storm Herons');
    const chi = await page.locator('.character-stats dd').nth(1).innerText();
    expect(parseInt(chi)).toBeLessThan(45);
  });
});

test('vow shortcuts and local music work with a focused button and blocked storage', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('Storage disabled', 'SecurityError');
      },
    });
  });
  await page.goto('./');
  await page.locator('#music').click();
  await expect(page.locator('#music')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#music')).toHaveAttribute('title', 'Music on');
  await page.locator('button[data-chapter="3"]').click();
  await page.locator('#start').click();
  await expect(page.locator('button[data-vow="reed"]')).toBeFocused();
  await page.keyboard.press('Digit2');
  await expect(page.locator('#game')).toBeFocused();
  await page.keyboard.press('KeyC');
  await expect(page.locator('.journey-record')).toContainText('Storm Herons');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.locator('#chapters').click();
  await expect(page.locator('#save-info')).toContainText('This tab only');
  await expect(page.locator('#music')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#music').click();
  await expect(page.locator('#music')).toHaveAttribute('aria-pressed', 'false');
});

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'artifacts', 'iphone-preview');
const pages = ['home', 'workout', 'weight', 'nutrition', 'history', 'settings'];
const date = new Date().toISOString().slice(0, 10);
const priorDate = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
const updatedAt = new Date().toISOString();
const priorUpdatedAt = new Date(Date.now() - 86400000).toISOString();
const seed = {
  weights: [
    { id: 'preview-weight-0', value: 207.0, date: priorDate, updatedAt: priorUpdatedAt },
    { id: 'preview-weight-1', value: 205.2, date, updatedAt }
  ],
  workouts: [{ id: 'preview-workout-1', date, done: ['Easy walk or comfortable movement', 'Seated marching'], note: 'Preview entry', updatedAt }],
  nutrition: [{ id: 'preview-meal-1', date, name: 'Chicken and rice bowl', portion: '1 bowl', quantity: 1, calories: 480, protein: 38, carbs: 44, fat: 16, updatedAt }],
  water: { [date]: 4 },
  start: 210,
  goal: 155,
  height: '',
  trash: [],
  archive: [],
  recovery: [],
  deletedIds: [],
  restoredIds: [],
  trashRetentionDays: 30,
  recoveryRetentionDays: 30,
  defaultRecordDestination: 'ask'
};

function contentType(file) {
  if (file.endsWith('.html')) return 'text/html; charset=utf-8';
  if (file.endsWith('.js')) return 'text/javascript; charset=utf-8';
  if (file.endsWith('.svg')) return 'image/svg+xml';
  if (file.endsWith('.webmanifest')) return 'application/manifest+json';
  return 'application/octet-stream';
}

async function main() {
  fs.mkdirSync(output, { recursive: true });
  const server = http.createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
    const relative = pathname === '/' ? 'index.html' : pathname.split('/').filter(Boolean).join('/');
    const file = path.resolve(root, relative);
    if (!file.startsWith(root + path.sep)) {
      response.writeHead(403).end('Forbidden');
      return;
    }
    fs.readFile(file, (error, bytes) => {
      if (error) {
        response.writeHead(404).end('Not found');
        return;
      }
      response.writeHead(200, { 'Content-Type': contentType(file), 'Cache-Control': 'no-store' });
      response.end(bytes);
    });
  });

  await new Promise((resolve) => server.listen(4173, '127.0.0.1', resolve));
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true
    });
    await context.addInitScript(({ initialData }) => {
      localStorage.clear();
      localStorage.setItem('transformTrackerV1', JSON.stringify(initialData));
    }, { initialData: seed });

    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('dialog', (dialog) => dialog.accept());
    await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
    await page.locator('.tabs button[data-page="home"]').waitFor();
    await page.waitForFunction(() => document.querySelector('#latestWeight')?.textContent.includes('205.2'));

    const screenshotDir = path.join(output, '390x844');
    fs.mkdirSync(screenshotDir, { recursive: true });

    for (const id of pages) {
      await page.locator('.tabs button[data-page="' + id + '"]').click();
      await page.waitForFunction((pageId) => document.querySelector('.page.active')?.id === pageId, id);
      if (id === 'weight') assert.equal(await page.locator('#weightChart polyline').count(), 1, 'Gold weight trend chart did not render');
      const layout = await page.evaluate(() => ({
        width: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        navHeights: [...document.querySelectorAll('.tabs button')].map((button) => button.getBoundingClientRect().height)
      }));
      assert.ok(layout.scrollWidth <= layout.width + 1, id + ' overflows horizontally at 390px: ' + JSON.stringify(layout));
      assert.ok(Math.min(...layout.navHeights) >= 44, 'Navigation touch target is under 44px');
      await page.screenshot({ path: path.join(screenshotDir, id + '.png'), animations: 'disabled' });
    }

    for (const width of [320, 440]) {
      await page.setViewportSize({ width, height: width === 320 ? 780 : 956 });
      for (const id of pages) {
        await page.locator('.tabs button[data-page="' + id + '"]').click();
        await page.waitForFunction((pageId) => document.querySelector('.page.active')?.id === pageId, id);
        const layout = await page.evaluate(() => ({
          width: document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth,
          navHeights: [...document.querySelectorAll('.tabs button')].map((button) => button.getBoundingClientRect().height)
        }));
        assert.ok(layout.scrollWidth <= layout.width + 1, id + ' overflows horizontally at ' + width + 'px: ' + JSON.stringify(layout));
        if (id === 'settings') await page.screenshot({ path: path.join(output, 'settings-' + width + 'px.png'), animations: 'disabled' });
        assert.ok(Math.min(...layout.navHeights) >= 44, 'Navigation touch target is under 44px at ' + width + 'px');
      }
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.tabs button[data-page="history"]').click();
    await page.waitForFunction(() => document.querySelector('.page.active')?.id === 'history');

    const weightRow = page.locator('#activityHistory .history').filter({ hasText: 'Weight · ' + date });
    await weightRow.getByRole('button', { name: 'Archive entry' }).click();
    await page.waitForFunction(() => document.querySelector('#archiveHistory')?.textContent.includes('205.2'));
    await page.locator('#archiveFolderButton').click();
    await page.locator('#archiveHistory').getByRole('button', { name: 'Restore' }).click();
    await page.waitForFunction(() => document.querySelector('#activityHistory')?.textContent.includes('205.2 lb'));

    const restoredWeightRow = page.locator('#activityHistory .history').filter({ hasText: 'Weight · ' + date });
    await restoredWeightRow.getByRole('button', { name: 'Remove entry (choose Archive or Trash)' }).click();
    const rememberBox = await page.locator('#rememberRemoval').boundingBox();
    assert.ok(rememberBox && rememberBox.width <= 24 && rememberBox.height <= 24, 'Removal preference checkbox is oversized: ' + JSON.stringify(rememberBox));
    await page.screenshot({ path: path.join(screenshotDir, 'history-removal-choice.png'), animations: 'disabled' });
    await page.getByRole('button', { name: 'Move to Trash' }).click();
    await page.waitForFunction(() => document.querySelector('#trashHistory')?.textContent.includes('205.2'));
    await page.locator('#trashHistory').getByRole('button', { name: 'Move to Recovery' }).click();
    await page.waitForFunction(() => document.querySelector('#recoveryHistory')?.textContent.includes('205.2'));
    await page.locator('#recoveryFolderButton').click();
    await page.locator('#recoveryHistory').getByRole('button', { name: 'Restore' }).click();
    await page.waitForFunction(() => document.querySelector('#activityHistory')?.textContent.includes('205.2 lb'));

    const activeCount = await page.locator('#activityHistory .history').count();
    assert.equal(activeCount, 4, 'Archive, Trash, and Recovery restore cycle did not preserve all preview records');
    assert.deepEqual(pageErrors, [], 'The app raised a browser runtime error');
    console.log('iPhone layout, six-screen navigation, and Archive/Trash/Recovery restore smoke checks passed.');
    console.log('Screenshots saved to artifacts/iphone-preview/390x844.');
    await context.close();
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

/**
 * Capture the three README screenshots from a production build.
 * Serves dist/ on an ephemeral loopback port. Does not use the dev server.
 *
 * Run after `npm run build`: node scripts/capture-screenshots.mjs
 */
import { chromium, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';

const root = resolve('dist');
const out = resolve('docs/screenshots');
await mkdir(out, { recursive: true });
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    const file = resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
    if (!file.startsWith(`${root}/`)) { response.writeHead(403).end(); return; }
    const bytes = await readFile(file);
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
    response.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream');
    response.end(bytes);
  } catch { response.writeHead(404).end(); }
});
await new Promise(ready => server.listen(0, '127.0.0.1', ready));
const url = `http://127.0.0.1:${server.address().port}`;
const moves = ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'];
const browser = await chromium.launch({ channel: 'chrome', headless: true });

async function open(viewport, mobile) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    isMobile: mobile,
    hasTouch: mobile,
    colorScheme: 'dark',
  });
  await context.addInitScript(({ moves: savedMoves, key }) => {
    localStorage.setItem(key, JSON.stringify({ human: 'w', strength: 1500, moves: savedMoves }));
    localStorage.setItem('chess-coach.coach.v1', 'light');
  }, { moves, key: 'chess-coach.practice.v1' });
  const page = await context.newPage();
  await page.goto(url);
  await expect(page.locator('.board [data-piece]')).toHaveCount(32);
  await expect(page.getByRole('region', { name: 'Coach', exact: true })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  return { context, page };
}

try {
  const desktop = await open({ width: 1440, height: 1000 }, false);
  await expect(desktop.page.locator('.eval-bar')).toHaveAttribute('data-state', 'ready', { timeout: 45000 });
  await desktop.page.screenshot({ path: resolve(out, 'desktop-play.png'), animations: 'disabled' });

  await desktop.page.getByRole('button', { name: 'Opening topics', exact: true }).click();
  const study = desktop.page.getByRole('region', { name: 'Opening study', exact: true });
  await expect(study).toBeVisible();
  await expect(study.locator('h3', { hasText: 'Italian Game' })).toBeVisible();
  await expect(study.getByText('Loading the matching example game')).toBeHidden({ timeout: 20000 });
  await expect(study.getByText('White’s plan')).toBeVisible();
  const next = study.getByRole('button', { name: 'Next move', exact: true });
  for (let step = 0; step < 6; step += 1) await next.click();
  await expect(study.locator('.study-step-controls small')).toHaveText(/^6\//);
  await desktop.page.screenshot({ path: resolve(out, 'openings.png'), animations: 'disabled' });
  await desktop.context.close();

  const phone = await open({ width: 390, height: 844 }, true);
  await expect(phone.page.locator('.board-frame')).toBeVisible();
  await expect(phone.page.getByText('Italian Game')).toBeVisible({ timeout: 20000 });
  await phone.page.screenshot({ path: resolve(out, 'mobile-play.png'), animations: 'disabled' });
  await phone.context.close();
  console.log(`Screenshots written to ${out}`);
} finally {
  await browser.close();
  server.close();
}

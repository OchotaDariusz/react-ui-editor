// Run npm run test:editor after npx playwright install chromium.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';
import { testNewProject } from './test-new-project.mjs';
import { testWorkspace } from './test-workspace.mjs';
import { testSiteArchive } from './test-site-archive.mjs';
import { preview } from 'vite';

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
});
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
try {
  const page = await browser.newPage({ viewport: { width: 1540, height: 940 }, colorScheme: 'light' });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const test = id => page.getByTestId(id);
  const canvas = test('canvas-viewport');
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const original = await canvas.innerText();
  await test('dark-mode-toggle-btn').click();
  await page.locator('html.dark').waitFor();
  const contrast = await page.locator('[data-serp-device]').evaluate(async panel => {
    await Promise.all(panel.getAnimations({ subtree: true }).map(animation => animation.finished));
    const ctx = document.createElement('canvas').getContext('2d');
    function luminance(color) {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, value => {
        const c = value / 255;
        return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
      });
      return .2126 * r + .7152 * g + .0722 * b + .05;
    }
    const bg = luminance(getComputedStyle(panel).backgroundColor);
    return Array.from(panel.querySelectorAll('[data-testid]'), el => {
      const fg = luminance(getComputedStyle(el).color);
      return Math.max(fg / bg, bg / fg);
    });
  });
  assert.ok(contrast.length >= 3 && contrast.every(ratio => ratio >= 4.5), String(contrast));

  const badge = page.locator('#contrast-sample');
  await page.evaluate(() => {
    const sample = document.createElement('button');
    sample.id = 'contrast-sample';
    sample.className = 'bg-indigo-100 text-indigo-700 hover:bg-indigo-100/70';
    sample.textContent = 'Badge';
    sample.style.cssText = 'position:fixed;top:0;left:0;z-index:9999';
    document.body.appendChild(sample);
  });
  const background = el => getComputedStyle(el).backgroundColor;
  assert.equal(await badge.evaluate(background), 'rgb(35, 44, 80)');
  await badge.hover();
  assert.equal(await badge.evaluate(background), 'rgb(52, 54, 95)');
  await badge.evaluate(el => el.remove());

  await page.locator('[aria-controls="studio-file-menu"]').click();
  await test('open-webpage-import-btn').click();
  const upload = html => test('html-file-input').setInputFiles({
    name: 'example.htm', mimeType: 'text/html', buffer: Buffer.from(html),
  });
  await upload('  ');
  await test('webpage-import-error').waitFor();
  assert.equal(await canvas.innerText(), original);
  await upload(`<!doctype html><html><head><style>
    @import url('other.css'); html body { color: #252d32 } .hero { color: #7b2036 }
    </style></head><body><main><h1 class="hero" onclick="alert(1)">Heading</h1>
    <p>Paragraph</p><script>window.unwanted = true</script></main></body></html>`);
  await test('html-file-apply').click();
  const editor = page.locator('.ps-editor .cm-content');
  await editor.waitFor();
  assert.doesNotMatch(await editor.innerText(), /onclick|script|unwanted/);
  const heading = canvas.locator('h1.hero');
  const color = el => getComputedStyle(el).color;
  assert.equal(await heading.evaluate(color), 'rgb(123, 32, 54)');
  assert.equal(await canvas.locator('p').evaluate(color), 'rgb(37, 45, 50)');
  await heading.dblclick();
  const input = page.locator('[data-testid^="inline-edit-input-"]');
  await input.fill('Edited heading');
  await input.press('Enter');
  await editor.getByText('Edited heading', { exact: false }).first().waitFor();
  const undo = page.getByRole('button', { name: 'Cofnij (Ctrl+Z)' });
  await undo.click();
  assert.equal(await heading.innerText(), 'Heading');
  await undo.click();
  assert.equal(await canvas.innerText(), original);
  await testWorkspace(page);
  await testSiteArchive(page);
  await testNewProject(browser, server.resolvedUrls.local[0]);
  assert.deepEqual(errors, []);
  console.log('Dark preview contrast, HTML import, editing and undo passed');
} finally {
  await browser.close();
  await server.close();
}

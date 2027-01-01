import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { unzipSync } from 'fflate';

const vite = await createServer({ server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true } });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
});
const dir = await mkdtemp(join(tmpdir(), 'studio-'));
try {
  const { standaloneFiles, standaloneHtml } = await vite.ssrLoadModule('/src/utils/standalone.ts');
  const { generateFrameworkHtml } = await vite.ssrLoadModule('/src/utils/frameworkDocument.ts');
  const { buildConditionalPlainHtmlDocument } = await vite.ssrLoadModule('/src/utils/materialSupport.ts');
  const { INITIAL_NODES } = await vite.ssrLoadModule('/src/constants/editorDefaults.ts');
  const { packSite, indexSite } = await vite.ssrLoadModule('/src/utils/siteArchive.ts');
  const page = await browser.newPage({ offline: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('requestfailed', request => errors.push(request.url().slice(0, 100)));
  page.setDefaultTimeout(5000);
  for (const options of [
    { uiFramework: 'bootstrap', bootstrapVersion: '4.6.2' },
    { uiFramework: 'bootstrap', bootstrapVersion: '5.2.3' },
    { uiFramework: 'tailwind', tailwindVersion: 'v3' },
    { uiFramework: 'tailwind', tailwindVersion: 'v4' },
    { uiFramework: 'shadcn' },
    { uiFramework: 'material' },
  ]) {
    const { bootstrapVersion, uiFramework } = options;
    const source = uiFramework === 'material'
      ? buildConditionalPlainHtmlDocument({ nodes: INITIAL_NODES, themeVars: [], sharedThemeCss: '',
          forceMd2Assets: true, forceMd3Modules: ['@material/web/button/filled-button.js'] })
      : generateFrameworkHtml(INITIAL_NODES, options);
    const html = source.replace('</body>', '<div id="probe" class="p-4"></div></body>');
    const original = new Map([['index.html', html], ['nested/test.html', html], ['studio-assets/keep.txt', 'keep']]);
    const files = await standaloneFiles(indexSite('site', original));
    assert.equal(original.size, 3);
    assert.equal(files.get('studio-assets/keep.txt'), 'keep');
    assert.match(files.get('nested/test.html'), /\.\.\/studio-assets-1\//);
    const unpacked = unzipSync(packSite(files));
    for (const [path, data] of Object.entries(unpacked)) {
      await mkdir(dirname(join(dir, path)), { recursive: true });
      await writeFile(join(dir, path), data);
    }
    await writeFile(join(dir, 'single.html'), await standaloneHtml(html));
    for (const path of ['single.html', 'nested/test.html']) {
      await page.goto(pathToFileURL(join(dir, path)).href);
      if (bootstrapVersion) {
        assert.equal(await page.evaluate(() => window.bootstrap.Alert.VERSION), bootstrapVersion);
        assert.equal(await page.locator('#probe').evaluate(el => getComputedStyle(el).paddingTop), '24px');
      } else if (uiFramework === 'material') {
        assert.ok(await page.evaluate(() => window.mdc && !!customElements.get('md-filled-button')));
      } else {
        await page.waitForFunction(() => getComputedStyle(document.querySelector('#probe')).paddingTop === '16px');
      }
      assert.deepEqual(errors, []);
    }
    console.log(options, 'offline HTML and ZIP passed');
  }
} finally {
  await browser.close();
  await vite.close();
  await rm(dir, { recursive: true, force: true });
}

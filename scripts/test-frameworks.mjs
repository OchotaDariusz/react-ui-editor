// Run npm run test:frameworks after npx playwright install chromium.
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { INITIAL_NODES } from '../src/constants/editorDefaults.ts';
import { generateFrameworkJsx, frameworkCanvasCss } from '../src/utils/frameworkDocument.ts';
import { frameworkLibrary } from '../src/utils/frameworkLibrary.ts';
import { openStyledPage, updateStyledPage } from '../src/utils/projectStyle.ts';
import { UI_FRAMEWORK_PROFILES } from '../src/utils/uiFrameworkEngine.ts';
import { insertLibraryComponentAtSelection } from '../src/utils/uiLibrary.ts';

const frameworks = ['material', 'tailwind', 'shadcn', 'bootstrap'];
const editorCss = 'dist/assets/' + readdirSync('dist/assets').find(name => /^index-.*\.css$/.test(name));
const bundles = new Map();
for (const uiFramework of frameworks) {
  const style = {
    uiFramework, bootstrapVersion: '5.2.3',
    themeVars: UI_FRAMEWORK_PROFILES[uiFramework].defaultThemeVars,
    sharedThemeCss: `[data-node-id="root"] { --page-owner: ${uiFramework}; }`,
  };
  let nodes = openStyledPage(INITIAL_NODES, style);
  if (uiFramework === 'material') {
    const card = frameworkLibrary(uiFramework, style.bootstrapVersion).find(item => item.id === 'mui9-card');
    nodes = updateStyledPage(nodes, insertLibraryComponentAtSelection(nodes, 'root', card.blueprint).nodes);
  }
  const component = uiFramework === 'material' ? 'GeneratedMuiPage' : 'GeneratedUI';
  const contents = generateFrameworkJsx(nodes, style) + `
    import { createRoot } from 'react-dom/client';
    createRoot(document.getElementById('${uiFramework}')).render(<${component} />);`;
  const result = await build({
    stdin: { contents, loader: 'jsx', resolveDir: process.cwd() },
    bundle: true, minify: true, write: false, format: 'iife',
  });
  bundles.set(uiFramework, result.outputFiles[0].text);
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
});
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => route.request().url().endsWith('/bootstrap.min.css')
    ? route.fulfill({ path: 'node_modules/bootstrap/dist/css/bootstrap.min.css',
        headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'text/css' })
    : route.abort());

  const button = id => page.locator(`#${id} [data-node-id="btn-1"]`);
  async function mount(id) {
    await page.addScriptTag({ content: bundles.get(id) });
    await button(id).waitFor();
    if (id === 'bootstrap') {
      await page.waitForFunction(() => {
        const host = document.querySelector('#bootstrap > div');
        const primary = host.shadowRoot?.querySelector('.btn-primary');
        return primary && getComputedStyle(host).getPropertyValue('--bs-primary') === '#0d6efd'
          && getComputedStyle(primary).backgroundColor === 'rgb(13, 110, 253)';
      });
    }
    if (id === 'material') {
      assert.deepEqual(await page.locator('.studio-card-title').evaluate(el => {
        const css = getComputedStyle(el);
        return [css.fontSize, css.fontWeight];
      }), ['18px', '600']);
    }
  }

  for (const [index, first] of frameworks.entries()) {
    for (const second of frameworks.slice(index + 1)) {
      await page.setContent(`<!doctype html><div id="${first}"></div><div id="${second}"></div>`);
      if (first !== 'material') await page.addStyleTag({ path: editorCss });
      await mount(first);
      const snapshot = () => button(first).screenshot({ animations: 'disabled' });
      const before = await snapshot();
      if (first === 'material' && second !== 'bootstrap') await page.addStyleTag({ path: editorCss });
      await mount(second);
      for (const id of [first, second]) {
        const owner = await button(id).evaluate(el => getComputedStyle(el).getPropertyValue('--page-owner').trim());
        assert.equal(owner, id);
      }
      assert.ok(before.equals(await snapshot()), `${second} changed the ${first} button`);
      console.log(first, '+', second, 'passed');
    }
  }
  for (const bootstrapVersion of ['4.6.2', '5.2.3']) {
    await page.setContent('');
    await page.addStyleTag({ path: editorCss });
    const css = frameworkCanvasCss(INITIAL_NODES, { uiFramework: 'bootstrap', bootstrapVersion });
    await page.addStyleTag({ content: css });
    await page.evaluate(() => {
      document.body.innerHTML = '<div data-canvas-artboard="true" style="container:studio-canvas / inline-size;width:1024px"><div class="container py-3 mb-3"></div></div>';
    });
    assert.deepEqual(await page.locator('.container').evaluate(el => {
      const css = getComputedStyle(el);
      return [css.maxWidth, css.paddingTop, css.marginBottom];
    }), ['960px', '16px', '16px']);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

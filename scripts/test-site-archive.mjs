import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { strToU8, strFromU8, unzipSync, zipSync } from 'fflate';

const entry = 'demo/index.html';
const html = `<!doctype html>
<html><head><link rel="stylesheet" href="css/theme.css?v=42">
<script defer src="./js/app.js"></script>
<script type="module" src="js/module.js"></script>
</head><body>
<h1>Welcome</h1>
<img src="/images/logo%20blue.svg" alt="Logo">
<button id="go">Go</button><a href="about.htm">Next</a>
<script>document.body.dataset.inline = "yes"</script>
</body></html>`;
const icon = width => strToU8(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="12"><circle r="10" fill="blue"/></svg>`);
const files = {
  [entry]: strToU8(html),
  'demo/gallery.json': strToU8('{"src":"images/new.svg"}'),
  'demo/images/new.svg': icon(60),
  'demo/about.htm': strToU8('<h2>About</h2>'),
  'demo/css/theme.css': strToU8('@import "parts/base.css"; body {background-image:url("../images/logo%20blue.svg")}'),
  'demo/css/parts/base.css': strToU8('h1 {color:#116699}'),
  'demo/images/logo blue.svg': icon(24),
  'demo/js/app.js': strToU8('document.getElementById("go").onclick = e => e.target.textContent = "Clicked"'),
  'demo/js/module.js': strToU8('import { msg } from "./nested/values.js"; document.body.dataset.msg = msg'),
  'demo/js/nested/values.js': strToU8('export const msg = "ready"'),
  'demo/files/extra.bin': new Uint8Array([0, 255, 201, 60]),
};

export async function testSiteArchive(page) {
  const test = id => page.getByTestId(id);
  const initial = await test('canvas-viewport').innerText();
  async function open(bytes) {
    await page.locator('[aria-controls="studio-file-menu"]').click();
    await test('open-webpage-import-btn').click();
    await test('zip-file-input').setInputFiles({ name: 'site.zip', mimeType: 'application/zip', buffer: Buffer.from(bytes) });
  }
  await open(zipSync(files));
  const workspace = page.getByRole('dialog', { name: 'Edytor ZIP' });
  const preview = workspace.frameLocator('iframe');
  const heading = preview.locator('h1');
  await heading.waitFor();
  assert.equal(await heading.innerText(), 'Welcome');
  assert.equal(await preview.locator('body').getAttribute('data-inline'), null);
  assert.equal(await heading.evaluate(el => getComputedStyle(el).color), 'rgb(17, 102, 153)');
  assert.match(await preview.locator('body').evaluate(el => getComputedStyle(el).backgroundImage), /data:image\/svg\+xml/);
  assert.equal(await preview.locator('img').evaluate(el => el.naturalWidth), 24);
  await heading.click();
  await workspace.getByLabel('Tekst elementu').fill('Tea & coffee');
  await workspace.getByText('Zmień tekst').click();
  await preview.getByText('Tea & coffee').waitFor();
  await workspace.getByTitle('demo/css/parts/base.css').click();
  const editor = workspace.locator('.cm-content');
  await editor.click();
  await editor.press('Control+a');
  await page.keyboard.insertText('h1 {color:#a62358}');
  await workspace.getByTitle('demo/js/app.js').click();
  await editor.click();
  await editor.press('Control+End');
  const addition = ';document.getElementById("go").addEventListener("click", async () => { const data = await fetch("./gallery.json"); document.querySelector("img").src = (await data.json()).src; })';
  await page.keyboard.insertText(addition);
  await workspace.getByTitle('demo/images/logo blue.svg').click();
  await workspace.locator('.zip-image input[type=file]').setInputFiles({
    name: 'new.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(icon(42)),
  });
  await workspace.getByTitle('demo/images/logo blue.svg').getByLabel('Zmieniono').waitFor();
  await test('zip-run').click();
  await preview.locator('body[data-inline=yes][data-msg=ready]').waitFor();
  assert.equal(await heading.evaluate(el => getComputedStyle(el).color), 'rgb(166, 35, 88)');
  assert.equal(await preview.locator('img').evaluate(el => el.naturalWidth), 42);
  await preview.getByText('Go', { exact: true }).click();
  await preview.getByText('Clicked').waitFor();
  assert.equal(await preview.locator('body').evaluate(() => {
    try { return Boolean(parent.document); } catch { return false; }
  }), false);
  const updatedImage = Buffer.from(icon(60)).toString('base64');
  await preview.locator(`img[src$="${updatedImage}"]`).waitFor();
  await preview.locator('img').evaluate(el => el.decode());
  assert.equal(await preview.locator('img').evaluate(el => el.naturalWidth), 60);
  await preview.getByText('Next').click();
  await preview.getByText('About').waitFor();
  const download = page.waitForEvent('download');
  await test('zip-download').click();
  const bytes = await readFile(await (await download).path());
  const output = unzipSync(bytes);
  assert.deepEqual(Object.keys(output).sort(), Object.keys(files).sort());
  assert.equal(strFromU8(output[entry]), html.replace('Welcome', 'Tea &amp; coffee'));
  assert.equal(strFromU8(output['demo/css/parts/base.css']), 'h1 {color:#a62358}');
  assert.deepEqual(output['demo/images/logo blue.svg'], icon(42));
  assert.equal(strFromU8(output['demo/js/app.js']), strFromU8(files['demo/js/app.js']) + addition);
  for (const path of ['demo/js/module.js', 'demo/files/extra.bin', 'demo/css/theme.css']) {
    assert.deepEqual(output[path], files[path]);
  }
  await workspace.getByLabel('Zamknij edytor ZIP').click();
  assert.equal(await test('canvas-viewport').innerText(), initial);
  await open(bytes);
  await preview.getByText('Tea & coffee').waitFor();
  await test('zip-edit-canvas').click();
  const frame = test('canvas-viewport').getByTestId('zip-canvas-frame');
  const canvas = frame.contentFrame();
  await canvas.locator('h1').waitFor();
  assert.equal(await canvas.locator('body').getAttribute('data-inline'), null);
  assert.equal(await canvas.locator('h1').evaluate(el => getComputedStyle(el).color), 'rgb(166, 35, 88)');
  assert.equal(await canvas.locator('img').evaluate(el => el.naturalWidth), 42);

  // Mouse coordinates inside a zoomed artboard are relative to its unzoomed document.
  async function point(selector, y = 0.5) {
    const box = await frame.boundingBox();
    const scale = box.width / await frame.evaluate(el => el.clientWidth);
    const rect = await canvas.locator(selector).evaluate(el => el.getBoundingClientRect());
    return [box.x + (rect.left + rect.width * 0.4) * scale, box.y + (rect.top + rect.height * y) * scale];
  }
  async function drag(from, to) {
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(...to, { steps: 16 });
    await page.mouse.move(...to);
    await page.mouse.up();
  }
  await page.mouse.click(...await point('img'));
  const images = page.getByLabel('Obraz z ZIP');
  assert.equal(await images.inputValue(), 'images/logo%20blue.svg');
  await images.selectOption('images/new.svg');
  await canvas.locator(`img[src$="${updatedImage}"]`).waitFor();
  const undo = page.getByRole('button', { name: 'Cofnij (Ctrl+Z)' });
  await undo.click();
  await canvas.locator(`img[src$="${Buffer.from(icon(42)).toString('base64')}"]`).waitFor();
  await page.mouse.click(...await point('h1'));
  await page.locator('#inspector-node-content').fill('Tea & cake');
  await page.locator('#inspector-node-classname').fill('hero');
  await test('zip-inspector-style').fill('letter-spacing: 2px');
  await canvas.locator('h1.hero[style]').waitFor();
  assert.equal(await canvas.locator('h1').innerText(), 'Tea & cake');
  await drag(await point('h1'), await point('#go', 0.8));
  await canvas.locator('#go + h1').waitFor();
  await undo.click();
  await canvas.locator('h1 + img').waitFor();
  await page.getByRole('button', { name: 'Ponów (Ctrl+Y)' }).click();
  await canvas.locator('#go + h1').waitFor();
  const tile = await test('component-tile-text').boundingBox();
  await drag([tile.x + tile.width / 2, tile.y + tile.height / 2], await point('h1', 0.8));
  await canvas.locator('h1 + p').waitFor();
  await undo.click();
  await canvas.locator('h1 + a').waitFor();
  await test('zip-canvas-apply').click();
  await preview.getByText('Tea & cake').waitFor();
  await test('zip-run').click();
  await preview.locator('body[data-inline=yes][data-msg=ready]').waitFor();
  await preview.getByText('Go', { exact: true }).click();
  await preview.getByText('Clicked').waitFor();
  const editedDownload = page.waitForEvent('download');
  await test('zip-download').click();
  const edited = unzipSync(await readFile(await (await editedDownload).path()));
  assert.deepEqual(Object.keys(edited).sort(), Object.keys(output).sort());
  for (const path in output) {
    if (path !== entry) assert.deepEqual(edited[path], output[path], path);
  }
  const editedPage = strFromU8(edited[entry]);
  assert.match(editedPage, /<button id="go">Go<\/button>\s*<h1[^>]*>Tea &amp; cake<\/h1>/);
  assert.doesNotMatch(editedPage, /data-(?:node-id|zip-)|data:image/);
  await workspace.getByLabel('Strona HTML').selectOption('demo/about.htm');
  await test('zip-edit-canvas').click();
  await canvas.locator('h2').waitFor();
  await page.mouse.click(...await point('h2'));
  await page.locator('#inspector-node-content').fill('About us');
  const secondDownload = page.waitForEvent('download');
  await page.keyboard.press('Control+s');
  const second = unzipSync(await readFile(await (await secondDownload).path()));
  assert.equal(strFromU8(second['demo/about.htm']), '<h2>About us</h2>');
  assert.deepEqual(second[entry], edited[entry]);
  await workspace.getByLabel('Zamknij edytor ZIP').click();
  assert.equal(await test('canvas-viewport').innerText(), initial);
  // Serve the downloaded files unchanged to prove the site also works outside Studio.
  const standalone = await page.context().browser().newPage();
  try {
    await standalone.route('https://example.test/**', route => {
      const path = 'demo' + decodeURIComponent(new URL(route.request().url()).pathname);
      const contentType = { html: 'text/html', svg: 'image/svg+xml', css: 'text/css',
        js: 'text/javascript', json: 'application/json' }[path.split('.').pop()];
      return edited[path] ? route.fulfill({ contentType, body: Buffer.from(edited[path]) }) : route.abort();
    });
    await standalone.goto('https://example.test/index.html');
    await standalone.locator('body[data-inline=yes][data-msg=ready]').waitFor();
    assert.equal(await standalone.locator('h1.hero').innerText(), 'Tea & cake');
    assert.equal(await standalone.locator('h1').evaluate(el => getComputedStyle(el).letterSpacing), '2px');
    assert.equal(await standalone.locator('h1').evaluate(el => getComputedStyle(el).color), 'rgb(166, 35, 88)');
    assert.equal(await standalone.locator('img').evaluate(el => el.naturalWidth), 42);
    await standalone.getByText('Go', { exact: true }).click();
    await standalone.getByText('Clicked').waitFor();
    await standalone.locator('img[src="images/new.svg"]').waitFor();
  } finally {
    await standalone.close();
  }
  console.log('ZIP import, sandboxed JS, CSS, modules, images, canvas drag and drop, inspector and ZIP round trip passed');
}

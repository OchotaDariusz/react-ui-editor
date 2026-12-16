import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { strFromU8, unzipSync } from 'fflate';

export async function testWorkspace(page) {
  const tree = page.getByTestId('workspace-explorer');
  const item = name => tree.getByTitle(name, { exact: true });
  const button = name => tree.getByRole('button', { name, exact: true });
  const nameInput = tree.locator('input[name=name]');
  const confirmName = async name => {
    await nameInput.fill(name);
    await nameInput.press('Enter');
  };
  const editor = page.getByRole('dialog', { name: 'Edytor plików' });
  const initial = await page.getByTestId('canvas-viewport').innerText();
  await item('index.html').waitFor();
  const test = id => page.getByTestId(id);
  const undo = page.getByRole('button', { name: 'Cofnij (Ctrl+Z)' });
  const primary = el => getComputedStyle(el).getPropertyValue('--import-check').trim();
  const root = test('canvas-viewport').locator('[data-node-id="root"]');
  await test('import-styles-btn').click();
  await test('style-file-input').setInputFiles({
    name: 'theme.css', mimeType: 'text/css', buffer: Buffer.from(':root { --import-check: blue; }'),
  });
  await test('style-import-apply').click();
  assert.equal(await root.evaluate(primary), 'blue');
  assert.equal(await tree.evaluate(primary), '');
  await undo.click();
  assert.equal(await root.evaluate(primary), '');
  const directory = await mkdtemp(join(tmpdir(), 'studio-workspace-'));
  try {
    await mkdir(join(directory, 'scripts'));
    await writeFile(join(directory, 'scripts', 'main.js'), 'console.log("original")');
    await writeFile(join(directory, 'README.md'), 'Hello');
    await tree.getByTestId('workspace-open-folder').setInputFiles(directory);
    await item('scripts/main.js').waitFor();
    assert.equal(await item('index.html').count(), 0);
    await item('scripts/').click();
    assert.equal(await item('scripts/main.js').count(), 0);
    await item('scripts/').click();
    await item('scripts/main.js').click();
    assert.equal(await editor.getByTestId('zip-edit-canvas').isDisabled(), true);
    const code = editor.locator('.cm-content');
    await code.click();
    await code.press('Control+a');
    await page.keyboard.insertText('document.body.dataset.loaded = "updated"');
    await item('scripts/').press('F2');
    await confirmName('src');
    await item('src/main.js').waitFor();
    assert.equal(await code.innerText(), 'document.body.dataset.loaded = "updated"');
    await item('Wybierz folder główny').click();
    await item('Nowy folder').click();
    await confirmName('notes');
    await item('notes/').waitFor();
    await item('Nowy plik').click();
    await confirmName('draft.md');
    await item('notes/draft.md').waitFor();
    await code.click();
    await page.keyboard.insertText('Unsaved text');
    await item('notes/draft.md').press('F2');
    await confirmName('README.md');
    await tree.getByRole('alert').waitFor();
    await confirmName('notes/new.md');
    await item('notes/new.md').waitFor();
    const single = page.waitForEvent('download');
    await editor.getByTitle('Pobierz plik', { exact: true }).click();
    assert.equal(await readFile(await (await single).path(), 'utf8'), 'Unsaved text');
    await button('Opcje: notes/').click();
    page.once('dialog', dialog => dialog.dismiss());
    await button('Usuń').click();
    await item('notes/new.md').waitFor();
    page.once('dialog', dialog => dialog.accept());
    await item('notes/').press('Delete');
    await item('notes/').waitFor({ state: 'detached' });
    await editor.getByLabel('Zamknij edytor plików').click();
    await item('src/main.js').waitFor();
    await item('Wybierz folder główny').click();
    await tree.getByTestId('workspace-add-files').setInputFiles([
      { name: 'home.html', mimeType: 'text/html', buffer: Buffer.from('<h1>Local</h1><script src="src/main.js"></script>') },
      { name: 'DESIGN.md', mimeType: 'text/markdown', buffer: Buffer.from('---\ncolors:\n  primary: "#153949"\n---\n```css\nh1 { color: var(--color-primary); }\n```') },
      { name: 'extra.bin', mimeType: 'application/octet-stream', buffer: Buffer.from([255, 0, 5]) },
    ]);
    await item('home.html').click();
    await button('Opcje: DESIGN.md').click();
    await tree.locator('.we-menu').getByText('Importuj style').click();
    await test('style-import-preview').waitFor();
    assert.match(await test('style-import-preview').inputValue(), /--color-primary: #153949/);
    await test('style-import-apply').click();
    const preview = editor.frameLocator('iframe');
    await preview.locator('head > style').nth(1).waitFor({ state: 'attached' });
    assert.equal(await preview.locator('h1').evaluate(el => getComputedStyle(el).color), 'rgb(21, 57, 73)');
    await editor.getByText('Cofnij import').click();
    await editor.getByTestId('zip-edit-canvas').click();
    const canvas = page.getByTestId('zip-canvas-frame').contentFrame();
    await canvas.getByText('Local').waitFor();
    await test('import-styles-btn').click();
    await page.getByLabel('Style z obszaru roboczego').selectOption('DESIGN.md');
    await test('style-import-apply').click();
    const imported = canvas.locator('head > style').nth(1);
    await imported.waitFor({ state: 'attached' });
    assert.equal(await canvas.locator('h1').evaluate(el => getComputedStyle(el).color), 'rgb(21, 57, 73)');
    await undo.click();
    await imported.waitFor({ state: 'detached' });
    await page.getByTestId('layer-item-zip-1').click();
    await page.locator('#inspector-node-content').fill('Edited');
    await item('src/main.js').press('F2');
    await confirmName('src/new.js');
    await canvas.getByText('Edited').waitFor();
    await page.getByTestId('zip-canvas-apply').click();
    await editor.getByTestId('zip-run').click();
    await preview.locator('body[data-loaded=updated]').waitFor();
    const download = page.waitForEvent('download');
    await editor.getByTestId('zip-download').click();
    const saved = unzipSync(await readFile(await (await download).path()));
    assert.deepEqual(Object.keys(saved).sort(), ['DESIGN.md', 'README.md', 'extra.bin', 'home.html', 'src/new.js']);
    assert.equal(strFromU8(saved['src/new.js']), 'document.body.dataset.loaded = "updated"');
    assert.equal(strFromU8(saved['home.html']), '<h1>Edited</h1><script src="src/new.js"></script>');
    assert.deepEqual(Array.from(saved['extra.bin']), [255, 0, 5]);
    assert.equal(await readFile(join(directory, 'scripts', 'main.js'), 'utf8'), 'console.log("original")');
    await editor.getByLabel('Zamknij edytor plików').click();
    await item('Wróć do plików bieżącego projektu').click();
    await item('index.html').waitFor();
    assert.equal(await page.getByTestId('canvas-viewport').innerText(), initial);
    console.log('Local folder, nested explorer, file operations, canvas edits and downloads passed');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

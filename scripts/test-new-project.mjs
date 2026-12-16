import assert from 'node:assert/strict';

export async function testNewProject(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1540, height: 940 } });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const test = id => page.getByTestId(id);
  const canvas = test('canvas-viewport');
  const dialog = test('new-project-dialog');
  const create = test('create-project-btn');
  const name = test('new-project-name');
  const storageKey = 'react_ui_editor_saved_projects_v1';
  const records = () => page.evaluate(key => JSON.parse(localStorage.getItem(key) || '[]'), storageKey);
  const open = async () => {
    await page.locator('[aria-controls="studio-file-menu"]').click();
    await test('new-project-btn').click();
    await dialog.waitFor();
  };
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  const original = await canvas.innerText();
  await test('projects-library-btn').click();
  await test('library-new-project-btn').click();
  await name.fill('   ');
  assert.ok(await create.isDisabled());
  await dialog.getByRole('radio', { name: 'Material UI' }).check();
  await page.keyboard.press('Escape');
  await test('project-library-modal').waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await canvas.innerText(), original);
  assert.deepEqual(await records(), []);

  await page.keyboard.press('Control+Shift+p');
  await test('command-palette-input').fill('Nowy projekt');
  await test('command-palette-input').press('Enter');
  await dialog.waitFor();
  for (const [id, label, library] of [
    ['bootstrap', 'Bootstrap', 'bootstrap-4.6.2'], ['material', 'Material UI', 'mui-v9'],
    ['shadcn', 'shadcn/ui', 'shadcn'], ['tailwind', 'Tailwind CSS', 'tailwind'],
  ]) {
    if (id !== 'bootstrap') await open();
    assert.equal(await dialog.getByRole('checkbox').count(), 0);
    await name.fill(label);
    await dialog.getByRole('radio', { name: label }).check();
    if (id === 'bootstrap') {
      await dialog.getByLabel('Wersja Bootstrap').selectOption('4.6.2');
      await dialog.getByLabel('Format kodu').selectOption('html5');
    }
    if (id === 'tailwind') await dialog.getByLabel('Wersja Tailwind CSS').selectOption('v3');
    await create.click();
    await test('empty-canvas-cue').waitFor();
    assert.equal(await canvas.getAttribute('data-framework'), id);
    assert.ok(await page.getByRole('button', { name: 'Cofnij (Ctrl+Z)' }).isDisabled());
    const [blank] = await records();
    assert.equal(blank.nodeCount, 1);
    assert.equal(blank.name, label);
    assert.equal(blank.uiFramework, id);
    assert.equal(blank.targetFramework, 'html5');
    if (id === 'tailwind') assert.equal(blank.tailwindVersion, 'v3');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await test('empty-canvas-cue').waitFor();
    assert.equal(await canvas.getAttribute('data-framework'), id);
    await test('component-tile-button').click();
    await test('quick-save-project-btn').click();
    const [saved] = await records();
    assert.equal(saved.id, blank.id);
    assert.equal(saved.nodeCount, 2);
    assert.equal(saved.nodes[saved.nodes.root.children[0]].sourceLibrary, library);
  }

  // A failed library write must leave the current project and its edits intact.
  await test('component-tile-heading').click();
  const previous = await canvas.innerText();
  const saved = await records();
  await open();
  assert.ok(await dialog.getByRole('checkbox').isChecked());
  await name.fill('Fresh start');
  await dialog.getByRole('radio', { name: 'Material UI' }).check();
  await page.evaluate(key => localStorage.setItem(key, 'invalid'), storageKey);
  await create.click();
  await dialog.getByRole('alert').waitFor();
  assert.equal(await canvas.innerText(), previous);
  await page.evaluate(([key, data]) => localStorage.setItem(key, JSON.stringify(data)), [storageKey, saved]);
  await create.click();
  await test('empty-canvas-cue').waitFor();
  const [fresh, draft, ...unchanged] = await records();
  assert.equal(fresh.name, 'Fresh start');
  assert.equal(draft.name, 'Szkic — Tailwind CSS');
  assert.equal(draft.nodeCount, 3);
  assert.deepEqual(unchanged, saved);
  await test('projects-library-btn').click();
  assert.match(await test(`saved-project-card-${fresh.id}`).innerText(), /Material UI/);
  await test(`project-open-btn-${draft.id}`).click();
  assert.equal(await canvas.innerText(), previous);
  assert.equal(await canvas.getAttribute('data-framework'), 'tailwind');

  await page.getByRole('button', { name: 'Code & scripts' }).click();
  await page.locator('button[aria-label="Add snippet"]').click();
  await page.locator('dialog.code-workspace').getByRole('button', { name: 'Close', exact: true }).click();
  await open();
  await name.fill('Protect script edits');
  assert.ok(await create.isDisabled());
  await dialog.getByRole('alert').waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Code & scripts' }).click();
  assert.ok(await page.getByRole('button', { name: 'Discard' }).isEnabled());
  assert.deepEqual(errors, []);
  await page.close();
  console.log('New projects, all four frameworks, reload, draft protection and recovery passed');
}

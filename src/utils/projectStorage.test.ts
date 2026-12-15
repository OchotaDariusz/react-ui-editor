import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SEO_METADATA, DEFAULT_THEME_VARS, INITIAL_NODES } from '../constants/editorDefaults';
import { createAutoSaveController } from './autoSave';
import { parseNodesJson } from './editorLogic';
import {
  createSavedProjectRecord,
  isValidSavedProjectRecord,
  mergeSavedProject,
  parseImportedProjectJson,
  renameSavedProject,
  updateStoredProjects,
  type ProjectCaptureInput,
} from './projectStorage';

const page: ProjectCaptureInput = {
  name: 'Portfolio',
  nodes: INITIAL_NODES,
  themeVars: DEFAULT_THEME_VARS,
  seoMeta: DEFAULT_SEO_METADATA,
  sharedThemeCss: '',
  tailwindVersion: 'v4',
  bootstrapVersion: '5.2.3',
  enableMd2: false,
  enableMd3: false,
};

test('omitting a description keeps it, while explicitly clearing it removes it', () => {
  const saved = createSavedProjectRecord({ ...page, description: 'Original' });
  assert.equal(createSavedProjectRecord(page, saved).description, 'Original');
  assert.equal(createSavedProjectRecord({ ...page, description: '  ' }, saved).description, '');
});

test('project files restore embedded styles and legacy Material preferences', () => {
  const projectStyle = { uiFramework: 'bootstrap', bootstrapVersion: '4.6.2', themeVars: DEFAULT_THEME_VARS };
  const nodes = { root: { ...INITIAL_NODES.root, children: [], projectStyle } };
  const imported = parseImportedProjectJson(JSON.stringify({ project: { nodes } }));
  assert.equal(imported?.uiFramework, 'bootstrap');
  assert.equal(imported?.bootstrapVersion, '4.6.2');
  assert.deepEqual(imported?.themeVars, DEFAULT_THEME_VARS);

  const legacy = { nodes: INITIAL_NODES, enableMd3: true };
  assert.equal(parseImportedProjectJson(JSON.stringify(legacy))?.uiFramework, 'material');
  const explicit = { ...legacy, uiFramework: 'tailwind', themeVars: [] };
  assert.equal(parseImportedProjectJson(JSON.stringify(explicit))?.uiFramework, 'tailwind');
});

test('tree edits, saved projects and imports reject broken node links', () => {
  const root = INITIAL_NODES.root;
  const child = INITIAL_NODES['hero-1'];
  for (const nodes of [
    { root: null },
    { root: { ...root, children: ['root'] } },
    { root: { ...root, children: ['toString'] } },
    { ...INITIAL_NODES, root: { ...root, children: [] } },
    { ...INITIAL_NODES, root: { ...root, children: ['hero-1', 'hero-1'] } },
    { ...INITIAL_NODES, 'hero-1': { ...child, parentId: 'btn-1' } },
    { ...INITIAL_NODES, 'hero-1': { ...child, props: { className: 123 } } },
  ]) {
    const record = { ...page, id: 'broken', nodes };
    assert.equal(parseNodesJson(JSON.stringify(nodes)).ok, false);
    assert.equal(isValidSavedProjectRecord(record), false);
    assert.equal(parseImportedProjectJson(JSON.stringify(record)), null);
  }
  assert.equal(parseImportedProjectJson(JSON.stringify({ ...page, themeVars: [null] })), null);
});

test('library edits retain unrelated records and report failed writes without losing the previous save', () => {
  const first = createSavedProjectRecord({ ...page, id: 'a', now: 1 });
  const second = createSavedProjectRecord({ ...page, id: 'b', now: 2 });
  const unknown = { version: 99 };
  let raw = JSON.stringify([first, unknown]);
  const storage = {
    getItem: () => raw,
    setItem: (_key: string, value: string) => { raw = value; },
  };
  const add = updateStoredProjects(projects => mergeSavedProject(projects, second), storage);
  assert.deepEqual(add, [second, first]);
  assert.deepEqual(JSON.parse(raw), [second, first, unknown]);

  const previous = raw;
  const rename = () => updateStoredProjects(projects => renameSavedProject(projects, 'a', 'Updated', 3), storage);
  const write = storage.setItem;
  storage.setItem = () => { throw new Error('QuotaExceededError'); };
  assert.equal(rename(), null);
  assert.equal(raw, previous);
  storage.setItem = write;
  assert.equal(rename()?.[0].name, 'Updated');
  raw = 'invalid JSON';
  assert.equal(rename(), null);
  assert.equal(raw, 'invalid JSON');
});

test('an idle canvas leaves a newer autosave intact until the user edits again', () => {
  let nodes = INITIAL_NODES;
  let raw: string | null = null;
  let writes = 0;
  const controller = createAutoSaveController({
    getNodes: () => nodes,
    storageKey: 'canvas',
    initialSerialized: JSON.stringify(nodes),
    storage: {
      getItem: () => raw,
      setItem: (_key, value) => {
        raw = value;
        writes++;
      },
    },
  });
  assert.equal(controller.flush(), true);
  assert.equal(controller.flush(), true);
  assert.equal(writes, 1);
  const newer = { ...nodes, root: { ...nodes.root, name: 'Other tab' } };
  raw = JSON.stringify(newer);
  assert.equal(controller.flush(), false);
  assert.equal(raw, JSON.stringify(newer));
  nodes = { ...nodes, root: { ...nodes.root, name: 'Local edit' } };
  assert.equal(controller.flush(), true);
  assert.equal(raw, JSON.stringify(nodes));
});

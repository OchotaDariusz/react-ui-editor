import assert from 'node:assert/strict';
import test from 'node:test';
import type { NodesMap } from '../types/editor';
import { SECTION_CATEGORIES, SECTION_PRESETS, filterSectionPresets } from './sectionPresets';
import { countBlueprintNodes, insertLibraryComponentAtSelection } from './uiLibrary';
import { generateReactJSX } from './editorLogic';
import { LUCIDE_ICON_MAP } from '../constants/lucideIcons';

const emptyCanvas = (): NodesMap => ({
  root: { id: 'root', type: 'Container', name: 'Canvas', parentId: null, props: { className: 'w-full' }, children: [] },
});

test('section search combines keywords with categories and ignores case/diacritics', () => {
  assert.deepEqual(filterSectionPresets('hero', '  HERO   PRODUKT ').map((item) => item.id), ['section-hero-split']);
  assert.deepEqual(filterSectionPresets('contact', 'PYTANIA').map((item) => item.id), ['section-faq']);
  assert.deepEqual(filterSectionPresets('pricing', 'hero'), []);
  assert.deepEqual(filterSectionPresets('navigation', 'nagłówek').map((item) => item.id), ['section-navigation']);
  assert.deepEqual(filterSectionPresets('all', 'no-such-section'), []);
  assert.equal(filterSectionPresets('all', '   ').length, SECTION_PRESETS.length);
});

test('section catalog covers each advertised category with unique identities', () => {
  assert.ok(SECTION_PRESETS.length >= 8);
  assert.equal(new Set(SECTION_PRESETS.map((item) => item.id)).size, SECTION_PRESETS.length);
  for (const { id } of SECTION_CATEGORIES) {
    assert.ok(filterSectionPresets(id, '').length > 0, `Empty category: ${id}`);
  }
});

test('every section inserts as a complete editable tree and exports its content', () => {
  for (const preset of SECTION_PRESETS) {
    let counter = 0;
    const original = emptyCanvas();
    const inserted = insertLibraryComponentAtSelection(original, 'root', preset.blueprint, () => `node-${++counter}`);
    assert.ok(inserted.createdId, preset.id);
    assert.deepEqual(original.root.children, [], 'Insertion must preserve previous history');
    assert.equal(Object.keys(inserted.nodes).length - 1, countBlueprintNodes(preset.blueprint), preset.id);
    assert.deepEqual(inserted.nodes.root.children, [inserted.createdId]);
    for (const node of Object.values(inserted.nodes)) {
      if (node.type === 'Icon') assert.ok(LUCIDE_ICON_MAP[node.props.iconName!], `Unsupported icon ${node.props.iconName} in ${preset.id}`);
      for (const childId of node.children) {
        assert.equal(inserted.nodes[childId]?.parentId, node.id, `Broken relationship in ${preset.id}`);
      }
      if (node.parentId) assert.ok(inserted.nodes[node.parentId].children.includes(node.id));
    }
    const jsx = generateReactJSX(inserted.nodes);
    assert.ok(jsx.includes('md:'), `Missing responsive layout in ${preset.id}`);
    assert.ok(jsx.includes(preset.blueprint.props.className!), `Root styling missing in ${preset.id}`);
  }
});

test('reusing a section creates independent editable copies without changing catalog data', () => {
  const preset = SECTION_PRESETS.find((item) => item.id === 'section-pricing')!;
  const catalogBefore = JSON.stringify(preset);
  let counter = 0;
  const nextId = () => `node-${++counter}`;
  const first = insertLibraryComponentAtSelection(emptyCanvas(), 'root', preset.blueprint, nextId);
  const second = insertLibraryComponentAtSelection(first.nodes, 'root', preset.blueprint, nextId);
  assert.equal(second.nodes.root.children.length, 2);
  assert.notEqual(first.createdId, second.createdId);
  second.nodes[second.createdId!].props.className = 'p-0';
  assert.equal(first.nodes[first.createdId!].props.className, preset.blueprint.props.className);
  assert.equal(JSON.stringify(preset), catalogBefore);
});

test('a section inserted beside a leaf follows its anchor instead of replacing existing content', () => {
  const nodes = emptyCanvas();
  nodes.root.children = ['first', 'second'];
  for (const id of nodes.root.children) nodes[id] = { id, type: 'Text', name: id, content: id, parentId: 'root', props: {}, children: [] };
  let counter = 0;
  const result = insertLibraryComponentAtSelection(nodes, 'first', SECTION_PRESETS[0].blueprint, () => `section-${++counter}`);
  assert.deepEqual(result.nodes.root.children, ['first', result.createdId, 'second']);
  assert.equal(result.nodes.first, nodes.first);
  assert.equal(result.nodes.second, nodes.second);
});

test('library insertion cannot modify a locked destination or its descendants', () => {
  const nodes = emptyCanvas();
  nodes.root.children = ['locked'];
  nodes.locked = { id: 'locked', name: 'Locked section', type: 'Container', parentId: 'root', props: {}, locked: true, children: ['child'] };
  nodes.child = { id: 'child', name: 'Child', type: 'Container', parentId: 'locked', props: {}, children: [] };
  for (const target of ['locked', 'child']) {
    const result = insertLibraryComponentAtSelection(nodes, target, SECTION_PRESETS[0].blueprint);
    assert.equal(result.nodes, nodes);
    assert.equal(result.createdId, null);
  }
});

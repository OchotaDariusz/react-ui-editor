import assert from 'node:assert/strict';
import test from 'node:test';
import { transformSync } from 'esbuild';
import { DEFAULT_THEME_VARS, INITIAL_NODES } from '../constants/editorDefaults';
import { bindSourceNodes, changePageFramework, openStyledPage, updateStyledPage } from './projectStyle';
import { generateFrameworkHtml, generateFrameworkJsx, frameworkCanvasCss } from './frameworkDocument';
import { frameworkLibrary } from './frameworkLibrary';
import { summarizeCanvasFrameworks } from './uiFrameworkEngine';
import { commitHistory, redoHistory, undoHistory } from './editorHistory';
import { insertLibraryComponentAtSelection } from './uiLibrary';
import { reconcilePage, serializePage } from './pageSource';
import { parseImportedProjectJson } from './projectStorage';
import { applySizeClassesToClassName } from './smartGuides';
import { selectedJsx } from './nodeExportPreview';

const initial = openStyledPage(INITIAL_NODES, {
  uiFramework: 'tailwind', bootstrapVersion: '5.2.3', themeVars: DEFAULT_THEME_VARS,
});

test('one project framework controls style injection, component insertion, JSX and HTML', () => {
  for (const id of ['tailwind', 'bootstrap', 'material', 'shadcn'] as const) {
    const tree = changePageFramework(initial, id);
    const style = tree.root.projectStyle!;
    const html = generateFrameworkHtml(tree, style);
    const jsx = generateFrameworkJsx(tree, style);
    const css = frameworkCanvasCss(tree, style);
    assert.equal(css.includes('--bs-primary'), id === 'bootstrap');
    assert.equal(css.includes('--primary-foreground:'), id === 'shadcn');
    assert.equal(html.includes('data-bootstrap-version='), id === 'bootstrap');
    assert.equal(html.includes('tailwindcss'), id === 'tailwind' || id === 'shadcn');
    assert.equal(jsx.includes('@mui/material'), id === 'material');
    assert.equal(jsx.includes('bootstrap.min.css'), id === 'bootstrap');
    assert.equal(jsx.includes('function Button('), id === 'shadcn');
    assert.equal(selectedJsx(tree, 'btn-1').startsWith('<Button'), id === 'material' || id === 'shadcn');
    assert.equal(serializePage(tree).html.includes('data-slot='), id === 'shadcn');
    transformSync(jsx, { loader: 'jsx', logLevel: 'silent' });
    const library = frameworkLibrary(id, style.bootstrapVersion);
    assert.ok(library.length > 0);
    for (const item of library) {
      const added = insertLibraryComponentAtSelection(tree, 'root', item.blueprint);
      const next = updateStyledPage(tree, added.nodes);
      assert.equal(summarizeCanvasFrameworks(next, id).isAlignedWithActive, true, item.name);
    }
  }
});

test('resizing a Material element keeps framework-neutral dimensions and valid slot overrides in exports', () => {
  const tree = changePageFramework(initial, 'material');
  const button = tree['btn-1'];
  const resized = applySizeClassesToClassName(button.props.className, 184, 48, { useStudioSize: true });
  const className = applySizeClassesToClassName(resized, 210, null, { useStudioSize: true });
  assert.equal(className, 'studio-inline studio-size-h-48 studio-size-w-210');
  tree[button.id] = { ...button, props: { ...button.props, className }, materialMeta: {
    ...button.materialMeta, slotOverrides: { '.MuiButton-startIcon': 'margin-right: 8px;' },
  } };
  const options = tree.root.projectStyle!;
  const jsx = generateFrameworkJsx(tree, options);
  assert.match(jsx, /marginRight/);
  transformSync(jsx, { loader: 'jsx', logLevel: 'silent' });
  for (const output of [jsx, generateFrameworkHtml(tree, options), frameworkCanvasCss(tree, options)]) {
    assert.match(output, /width: 210px/);
    assert.match(output, /height: 48px/);
    assert.doesNotMatch(output, /184px/);
  }
});

test('switches preserve custom tokens, undo palette and framework together, and ignore reselection', () => {
  const page = openStyledPage(initial, {
    ...initial.root.projectStyle!,
    themeVars: [...DEFAULT_THEME_VARS, { id: 'custom', name: '--brand', label: 'Brand', category: 'color', value: '#123456' }],
  });
  assert.equal(changePageFramework(page, 'tailwind'), page);
  const converted = changePageFramework(page, 'shadcn');
  const history = commitHistory({ present: page, past: [], future: [] }, converted);
  assert.equal(converted.root.projectStyle?.themeVars.find(t => t.id === 'custom')?.value, '#123456');
  const undo = undoHistory(history);
  assert.equal(undo.present, page);
  assert.equal(redoHistory(undo).present, converted);
  assert.equal(parseImportedProjectJson(JSON.stringify({ id: 'test', name: 'Page', nodes: converted, uiFramework: 'shadcn' }))?.uiFramework, 'shadcn');
});

test('pasting from another system, raw markup and phone overrides follow the project', () => {
  const tree = changePageFramework(initial, 'material');
  const markup = '<section class="authored"><button class="action studio-phone-p-2">Send</button></section>';
  const source = bindSourceNodes(tree, reconcilePage(tree, markup).nodes);
  const added = updateStyledPage(tree, source);
  const button = added[added[added.root.children[0]].children[0]];
  assert.equal(button.materialMeta?.componentTag, 'Button');
  assert.equal(button.props.className, 'action studio-phone-p-2');
  const switched = changePageFramework(added, 'bootstrap');
  const library = frameworkLibrary('shadcn', '5.2.3');
  const pasted = updateStyledPage(switched, insertLibraryComponentAtSelection(switched, 'root', library[0].blueprint).nodes);
  assert.equal(summarizeCanvasFrameworks(pasted, 'bootstrap').isAlignedWithActive, true);
  assert.doesNotMatch(serializePage(pasted).html, /data-slot=/);
  const style = pasted.root.projectStyle!;
  assert.match(frameworkCanvasCss(pasted, style), /@container studio-canvas \(width < 768px\)/);
  assert.match(generateFrameworkHtml(pasted, style), /@media \(width < 768px\)/);
  assert.match(generateFrameworkJsx(pasted, style), /studio-phone-p-2/);
});

test('opening saved Material cards migrates the original Tailwind presets and preserves custom classes', () => {
  const page = changePageFramework(initial, 'material');
  const style = page.root.projectStyle!;
  const card = frameworkLibrary('material', style.bootstrapVersion).find(item => item.id === 'mui9-card')!;
  const nodes = insertLibraryComponentAtSelection(page, 'root', card.blueprint).nodes;
  const title = Object.values(nodes).find(node => node.name === 'MUI Card Title')!;
  const body = Object.values(nodes).find(node => node.name === 'MUI Card Body')!;
  assert.equal(title.props.className, 'studio-card-title');
  title.props.className = 'text-lg font-semibold text-slate-900';
  body.props.className = 'text-sm text-slate-600 custom';
  const restored = openStyledPage(nodes, style);
  assert.equal(restored[title.id].props.className, 'studio-card-title');
  assert.equal(restored[body.id].props.className, 'text-sm text-slate-600 custom');
  assert.equal(title.props.className, 'text-lg font-semibold text-slate-900');
});

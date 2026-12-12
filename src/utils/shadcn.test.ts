import assert from 'node:assert/strict';
import test from 'node:test';
import { transformSync } from 'esbuild';
import { INITIAL_NODES } from '../constants/editorDefaults';
import { applyCode } from './codeWorkspace';
import { addNodeToTree, generateReactJSX } from './editorLogic';
import { generateHtmlExport } from './exportFormats';
import { serializePage, reconcilePage } from './pageSource';
import {
  buildShadcnCss, generateShadcnReactJsxExport, SHADCN_LIBRARY_COMPONENTS,
  SHADCN_THEME_VARS, toShadcnNode,
} from './shadcn';
import { insertLibraryComponentAtSelection } from './uiLibrary';

function createPage() {
  let tree: typeof INITIAL_NODES = { root: toShadcnNode({ ...INITIAL_NODES.root, children: [] }) };
  let id = 0;
  for (const component of SHADCN_LIBRARY_COMPONENTS) {
    const result = insertLibraryComponentAtSelection(tree, 'root', component.blueprint, () => 'item-' + (++id));
    assert.ok(result.createdId);
    tree = result.nodes;
  }
  return tree;
}

test('shadcn library components remain editable through source, canvas and plain HTML', () => {
  const page = createPage();
  assert.ok(Object.values(page).every(node => node.sourceLibrary === 'shadcn'));
  const markup = serializePage(page).html;
  assert.match(markup, /data-slot="card-footer"/);
  assert.match(markup, /data-variant="destructive"/);
  const next = reconcilePage(page, markup.replace('Open project', 'View project')).nodes;
  const button = Object.values(next).find(node => node.content === 'View project');
  assert.equal(button?.type, 'Button');
  assert.equal(button?.sourceLibrary, 'shadcn');
  const css = buildShadcnCss(SHADCN_THEME_VARS);
  assert.ok(css.startsWith('[data-node-id="root"]'));
  const html = generateHtmlExport(next, SHADCN_THEME_VARS, undefined, { sharedThemeCss: css });
  assert.match(html, /data-slot="input"/);
  assert.match(html, /--color-primary: #18181b/);
  assert.match(html, /data-variant="outline"/);
  assert.doesNotMatch(html, /bootstrap|@mui/);
});

test('shadcn conversion clears Material metadata while keeping semantic tags, IDs and code blocks', () => {
  const material = {
    ...INITIAL_NODES['btn-1'], sourceLibrary: 'mui-v9' as const,
    materialMeta: { componentTag: 'Button', muiProps: { variant: 'outlined' } },
    htmlAttrs: { 'aria-label': 'Book now' },
  };
  const button = toShadcnNode(material);
  assert.equal(button.sourceLibrary, 'shadcn');
  assert.equal(button.materialMeta, undefined);
  assert.deepEqual(button.htmlAttrs, { ...material.htmlAttrs, 'data-slot': 'button', 'data-variant': 'outline' });
  assert.equal(button.id, material.id);
  assert.equal(toShadcnNode(button), button);
  const block = addNodeToTree(INITIAL_NODES, 'root', 'CodeBlock', () => 'widget').nodes.widget;
  assert.equal(toShadcnNode(block), block);
});

test('local shadcn JSX compiles in both modes with no alias imports and preserves styles, icons, scripts and SEO', () => {
  const tree = addNodeToTree(createPage(), 'root', 'Icon', () => 'icon').nodes;
  tree.icon.props.iconName = 'Badge';
  tree.root.props.pageCss = 'form { max-width: 32rem; }';
  const page = applyCode(tree, 'root', {
    snippets: [{ id: 'init', name: 'Init', enabled: true, source: 'console.log("hello  world")' }],
    css: '', html: '',
  });
  const seo = { title: 'Preview', description: '', canonicalUrl: '' };
  for (const pretty of [true, false]) {
    const jsx = generateShadcnReactJsxExport(page, SHADCN_THEME_VARS, pretty, seo);
    assert.match(jsx, /function CardHeader\(/);
    assert.match(jsx, /<Button [^>]*variant="outline"/);
    assert.match(jsx, /<Card [^>]*as="form"/);
    assert.match(jsx, /<Input [^>]*type="email"/);
    assert.match(jsx, /<LucideBadge/);
    assert.match(jsx, /--color-primary: #18181b/);
    assert.match(jsx, /max-width: 32rem/);
    assert.match(jsx, /hello  world/);
    assert.match(jsx, /<title>Preview<\/title>/);
    assert.doesNotMatch(jsx, /@\/components|bootstrap|@mui/);
    assert.equal(jsx.match(/ref=\{codeRoot\}/g)?.length, 1);
    if (!pretty) assert.ok(!jsx.includes('\n'));
    transformSync(jsx, { loader: 'jsx', logLevel: 'silent' });
  }
});

test('generic React exporter includes only supplied styles and preserves selectors', () => {
  const plain = generateReactJSX(INITIAL_NODES);
  const styled = generateReactJSX(INITIAL_NODES, undefined, 'pretty', { css: '[data-node-id="hero-1"] { padding: 2rem; }' });
  assert.doesNotMatch(plain, /data-node-id|<style>/);
  assert.match(styled, /<style>/);
  assert.match(styled, /data-node-id="hero-1"/);
  assert.match(styled, /padding: 2rem/);
  transformSync(styled, { loader: 'jsx', logLevel: 'silent' });
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { transformSync } from 'esbuild';
import { INITIAL_NODES } from '../constants/editorDefaults';
import { generateFrameworkHtml, generateFrameworkJsx } from './frameworkDocument';
import { frameworkLibrary } from './frameworkLibrary';
import { reconcilePage, serializePage } from './pageSource';
import { openStyledPage, updateStyledPage } from './projectStyle';
import { frameworkSource } from './uiFrameworkEngine';
import { insertLibraryComponentAtSelection } from './uiLibrary';

for (const [uiFramework, bootstrapVersion] of [
  ['tailwind', '5.2.3'], ['material', '5.2.3'], ['bootstrap', '4.6.2'], ['bootstrap', '5.2.3'],
] as const) {
  const source = frameworkSource(uiFramework, bootstrapVersion);
  test(source + ' blocks preserve semantics, edits and framework-specific styles in exports', () => {
    const style = { uiFramework, bootstrapVersion, themeVars: [] };
    let tree = openStyledPage({ root: { ...INITIAL_NODES.root, children: [] } }, style);
    const library = frameworkLibrary(uiFramework, bootstrapVersion);
    assert.equal(new Set(library.map(item => item.id)).size, library.length);
    for (const id of ['article-search', 'event', 'faq', 'contact']) {
      const item = library.find(entry => entry.id === uiFramework + '-' + id);
      assert.ok(item);
      const added = insertLibraryComponentAtSelection(tree, 'root', item.blueprint);
      assert.ok(added.createdId);
      tree = updateStyledPage(tree, added.nodes);
    }

    const markup = serializePage(tree).html.replace('Reserve a seat', 'Join the workshop');
    const edited = reconcilePage(tree, markup).nodes;
    assert.equal(serializePage(edited).html, markup);
    assert.ok(Object.values(edited).every(node => node.sourceLibrary === source && node.type !== 'CodeBlock'));
    const html = generateFrameworkHtml(edited, style);
    const jsx = generateFrameworkJsx(edited, style);
    transformSync(jsx, { loader: 'jsx', logLevel: 'silent' });
    for (const output of [html, jsx]) {
      assert.match(output, /Join the workshop/);
      assert.match(output, /href="mailto:help@example.com"/);
      assert.match(output, /type="search"/);
      assert.match(output, /type="submit"/);
      assert.match(output, /<summary\b/);
      assert.doesNotMatch(output, /data-slot=/);
    }
    assert.match(html, /<details\b/);
    assert.equal(html.includes('tailwindcss'), uiFramework === 'tailwind');
    assert.equal(jsx.includes('bootstrap.min.css'), uiFramework === 'bootstrap');
    assert.equal(jsx.includes('@mui/material'), uiFramework === 'material');

    if (uiFramework === 'material') {
      assert.match(jsx, /<Box component="form"/);
      assert.match(jsx, /<Box component="details"/);
      for (const component of ['Card', 'Chip', 'Button', 'TextField']) assert.ok(jsx.includes('<' + component + ' '));
    } else if (uiFramework === 'bootstrap') {
      const v4 = bootstrapVersion === '4.6.2';
      for (const cls of ['badge-pill', 'badge-primary', 'mr-md-2', 'font-weight-bold']) assert.equal(markup.includes(cls), v4, cls);
      for (const cls of ['rounded-pill', 'bg-primary', 'me-md-2', 'fw-bold']) assert.equal(markup.includes(cls), !v4, cls);
    } else {
      assert.match(markup, /flex-col gap-3 md:flex-row/);
    }
  });
}

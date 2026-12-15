import assert from 'node:assert/strict';
import test from 'node:test';
import { transformSync } from 'esbuild';
import { INITIAL_NODES } from '../constants/editorDefaults';
import { frameworkCanvasCss, generateFrameworkHtml, generateFrameworkJsx } from './frameworkDocument';
import { frameworkTemplates } from './frameworkTemplates';
import { reconcilePage, serializePage } from './pageSource';
import { applyPageTemplateToTree, countBlueprintNodes, createCustomPageTemplateFromCanvas } from './pageTemplates';
import { openStyledPage, updateStyledPage } from './projectStyle';
import { frameworkSource, UI_FRAMEWORK_PROFILES } from './uiFrameworkEngine';

const profiles = [
  ['tailwind', '5.2.3'], ['bootstrap', '4.6.2'], ['bootstrap', '5.2.3'],
  ['material', '5.2.3'], ['shadcn', '5.2.3'],
] as const;

for (const [uiFramework, bootstrapVersion] of profiles) {
  const style = { uiFramework, bootstrapVersion, themeVars: UI_FRAMEWORK_PROFILES[uiFramework].defaultThemeVars };
  const page = openStyledPage(INITIAL_NODES, style);
  const source = frameworkSource(uiFramework, bootstrapVersion);
  const templates = frameworkTemplates(uiFramework, bootstrapVersion);
  const profile = uiFramework === 'bootstrap' ? uiFramework + ' ' + bootstrapVersion : uiFramework;
  test(profile + ' has distinct, complete responsive pages', () => {
    assert.ok(templates.length >= (uiFramework === 'shadcn' ? 5 : 3));
    assert.equal(new Set(templates.map(t => t.id)).size, templates.length);
    assert.ok(templates.every(t => t.kind === 'page' && t.root.sourceLibrary === source));
  });

  test(profile + ' saves and appends independently editable copies', () => {
    for (const { root, name } of templates) {
      const count = countBlueprintNodes(root);
      const original = applyPageTemplateToTree(page, 'root', root, 'replace').nodes;
      const saved = createCustomPageTemplateFromCanvas(original, name);
      assert.ok(saved);
      assert.equal(saved.nodeCount, count);
      const appended = applyPageTemplateToTree(original, 'root', saved.root, 'append');
      const tree = updateStyledPage(original, appended.nodes);
      assert.equal(Object.keys(tree).length, 2 * count + 1);
      const [first, second] = tree.root.children;
      assert.notEqual(first, second);
      assert.equal(second, appended.createdId);
      const html = serializePage(tree).html;
      assert.equal((html.match(/data-node-id=/g) || []).length, 2 * count + 1);
      assert.deepEqual(reconcilePage(tree, html).nodes, tree);
      const restored = applyPageTemplateToTree(page, 'root', saved.root, 'replace').nodes;
      const restoredTemplate = createCustomPageTemplateFromCanvas(restored, name);
      assert.deepEqual(restoredTemplate?.root, saved.root);
    }
  });

  for (const template of templates) {
    test(profile + ' ' + template.name + ' survives insertion, raw edits and exports', () => {
      const inserted = applyPageTemplateToTree(page, 'root', template.root, 'replace', { flattenChildrenOnReplace: true });
      const tree = updateStyledPage(page, inserted.nodes);
      assert.deepEqual(tree.root.children.map(id => tree[id].props.htmlTag), ['header', 'main', 'footer']);
      const nodes = Object.values(tree);
      for (const node of nodes) {
        assert.equal(node.sourceLibrary, source, node.name);
        assert.notEqual(node.type, 'CodeBlock', node.name);
        if (node.type === 'Input') assert.ok(node.htmlAttrs?.['aria-label']);
      }

      const sourceHtml = serializePage(tree).html;
      const roundTrip = reconcilePage(tree, sourceHtml).nodes;
      for (const node of nodes) assert.deepEqual(roundTrip[node.id], node);
      const headings = nodes.filter(node => node.props.htmlTag === 'h1');
      assert.equal(headings.length, 1);
      const [headline] = headings;
      const edited = reconcilePage(tree, sourceHtml.replace('>' + headline.content + '</h1>', '>Changed in source</h1>')).nodes;
      assert.equal(edited[headline.id].content, 'Changed in source');

      const html = generateFrameworkHtml(edited, style);
      const jsx = generateFrameworkJsx(edited, style);
      for (const output of [html, jsx]) {
        assert.ok(output.includes('Changed in source'));
        if (template.id.endsWith('-record-shop')) assert.ok(output.includes('repeating-radial-gradient'));
        if (template.id.endsWith('-conference')) {
          assert.ok(output.includes('type="email"'));
          assert.ok(output.includes('type="submit"'));
        }
        if (uiFramework === 'bootstrap' || uiFramework === 'material') {
          assert.ok(output.includes('studio-md-grid-cols-2'));
          assert.ok(output.includes('@media (min-width: 768px)'));
          assert.ok(!output.includes('md:grid-cols-2'));
        } else {
          assert.ok(output.includes('grid-cols-1') && output.includes('md:grid-cols-2'));
        }
      }
      if (uiFramework === 'bootstrap' || uiFramework === 'material') {
        assert.ok(frameworkCanvasCss(edited, style).includes('@container studio-canvas (min-width: 768px)'));
      }
      if (uiFramework === 'shadcn') assert.ok(jsx.includes('<Card') && jsx.includes('<Badge'));
      if (uiFramework === 'material') assert.ok(jsx.includes('<Card') && jsx.includes('<Chip'));
      if (uiFramework === 'bootstrap') assert.ok(html.includes(bootstrapVersion === '4.6.2' ? 'badge-pill' : 'rounded-pill'));
      transformSync(jsx, { loader: 'jsx', logLevel: 'silent' });
    });
  }
}

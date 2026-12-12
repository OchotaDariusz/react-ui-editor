import assert from 'node:assert/strict';
import test from 'node:test';
import { transformSync } from 'esbuild';
import { INITIAL_NODES } from '../constants/editorDefaults';
import { buildBootstrapPlainHtmlDocument } from './bootstrapSupport';
import { applyCode, readCode } from './codeWorkspace';
import { addNodeToTree, generateNodeJSXSnippet, generateReactJSX } from './editorLogic';
import { generateHtmlExport } from './exportFormats';
import { buildConditionalPlainHtmlDocument, generateMuiReactJsxExport } from './materialSupport';
import { applyPageTemplateToTree, createCustomPageTemplateFromCanvas } from './pageTemplates';
import { convertCanvasTreeToFramework } from './uiFrameworkEngine';

function codedPage() {
  const { nodes } = addNodeToTree(INITIAL_NODES, 'root', 'CodeBlock', () => 'widget');
  const withBlock = applyCode(nodes, 'widget', {
    html: '<button>Click  me</button>',
    css: 'button { color: red; }',
    snippets: [
      { id: 'one', name: 'Widget', enabled: true, source: 'console.log("widget  script")' },
      { id: 'two', name: 'Unused', enabled: false, source: 'console.log("disabled script")' },
    ],
  });
  return applyCode(withBlock, 'root', {
    html: '',
    css: '',
    snippets: [{
      id: 'page', name: 'Page', enabled: true,
      source: 'console.log(root.querySelector("[data-node-id=btn-1]"))',
    }],
  });
}

test('HTML exports include scoped markup and only enabled scripts, passive previews omit the runtime', () => {
  const nodes = codedPage();
  const options = { nodes, themeVars: [], sharedThemeCss: '', bootstrapVersion: '5.2.3' as const };
  const generators = [
    (includeScripts: boolean) => generateHtmlExport(nodes, [], undefined, { includeScripts }),
    (includeScripts: boolean) => buildBootstrapPlainHtmlDocument({ ...options, includeScripts }),
    (includeScripts: boolean) => buildConditionalPlainHtmlDocument({ ...options, includeScripts }),
  ];
  for (const generate of generators) {
    const passive = generate(false);
    assert.ok(passive.includes('@scope ([data-node-id="widget"])'));
    assert.ok(passive.includes('<button>Click  me</button>'));
    assert.ok(passive.includes('data-node-id="btn-1"'));
    assert.ok(!passive.includes('widget  script'));
    const exported = generate(true);
    assert.ok(exported.includes('widget  script'));
    assert.ok(exported.includes('data-node-id=btn-1'));
    assert.ok(!exported.includes('disabled script'));
  }
});

test('React and Material exports compile, keep script whitespace and bind exactly one page ref', () => {
  const nodes = codedPage();
  nodes.widget.htmlAttrs = { 'data-node-id': 'colliding', ref: 'duplicate' };
  for (const pretty of [true, false]) {
    for (const jsx of [
      generateReactJSX(nodes, undefined, pretty ? 'pretty' : 'minified'),
      generateMuiReactJsxExport(nodes, [], pretty),
    ]) {
      assert.equal(jsx.match(/ref=\{codeRoot\}/g)?.length, 1);
      assert.ok(jsx.includes('data-node-id="btn-1"'));
      assert.ok(jsx.includes('widget  script'));
      assert.ok(jsx.includes('Click  me'));
      assert.ok(!jsx.includes('colliding'));
      if (!pretty) assert.ok(!jsx.includes('\n'));
      transformSync(jsx, { loader: 'jsx', logLevel: 'silent' });
    }
  }
  assert.ok(!generateNodeJSXSnippet(nodes, 'root').includes('ref={codeRoot}'));
});

test('custom template replacement restores page scripts, block scripts and original selector targets', () => {
  const nodes = codedPage();
  for (const framework of ['material', 'bootstrap', 'tailwind'] as const) {
    const converted = convertCanvasTreeToFramework(nodes, framework, { bootstrapVersion: '5.2.3' });
    assert.deepEqual(readCode(converted.nodes, 'widget'), readCode(nodes, 'widget'));
    assert.deepEqual(readCode(converted.nodes, 'root'), readCode(nodes, 'root'));
  }
  const template = createCustomPageTemplateFromCanvas(nodes, 'Interactive page')!;
  const saved = JSON.parse(JSON.stringify(template.root));
  for (const flattenChildrenOnReplace of [true, false]) {
    const restored = applyPageTemplateToTree(INITIAL_NODES, 'root', saved, 'replace', { flattenChildrenOnReplace });
    assert.deepEqual(readCode(restored.nodes, 'root'), readCode(nodes, 'root'));
    assert.deepEqual(readCode(restored.nodes, 'widget'), readCode(nodes, 'widget'));
    assert.equal(restored.nodes['btn-1'].type, 'Button');
  }
  const appended = applyPageTemplateToTree(nodes, 'root', saved, 'append');
  assert.equal(appended.nodes.widget, nodes.widget);
  assert.deepEqual(readCode(appended.nodes, 'root'), readCode(nodes, 'root'));
  const replacement = applyPageTemplateToTree(nodes, 'root', {
    type: 'Text', name: 'New page', props: {}, content: 'Fresh content',
  }, 'replace');
  assert.deepEqual(readCode(replacement.nodes, 'root').snippets, []);
});

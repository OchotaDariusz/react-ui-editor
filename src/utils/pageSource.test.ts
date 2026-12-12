import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_NODES } from '../constants/editorDefaults';
import type { NodesMap } from '../types/editor';
import { addNodeToTree, duplicateNodeInTree, updateNodeInTree } from './editorLogic';
import { commitHistory, redoHistory, undoHistory } from './editorHistory';
import { applyCode, readCode } from './codeWorkspace';
import { setNodeCustomStyleCssInTree } from './cssEditor';
import { reconcilePage, serializePage, sourceNodeAt } from './pageSource';
import { SourceError } from './pageSyntax';
import { applyPageTemplateToTree, createCustomPageTemplateFromCanvas } from './pageTemplates';

test('visual changes round trip through source without history noise or metadata loss', () => {
  let tree = INITIAL_NODES;
  for (const type of ['Grid', 'Image', 'Input', 'Icon', 'CodeBlock'] as const) {
    tree = addNodeToTree(tree, 'root', type, () => type).nodes;
  }
  tree = applyCode(tree, 'CodeBlock', {
    html: '<div><input required><p>Unchanged &amp; raw</p></div>',
    css: 'p { color: red; }',
    snippets: [{ id: 'keep', name: 'Widget', enabled: false, source: 'console.log(root)' }],
  });
  const marked: NodesMap = { ...tree, 'heading-1': {
    ...tree['heading-1'], name: 'Custom name', hidden: true, sourceLibrary: 'mui-v9',
    materialMeta: { componentTag: 'Typography' }, themeOverrides: { color: 'blue' },
    customStyleCss: 'color: var(--color)', htmlAttrs: { 'aria-label': 'A & B "quoted"' },
    comments: [{ id: 'test', text: 'Keep', createdAt: 1 }],
  } };
  const page = serializePage(marked);
  assert.equal(reconcilePage(marked, page.html).nodes, marked);
  const changed = page.html.replace('Zbuduj interfejs React wizualnie', 'Use &lt; &amp; &gt;');
  const result = reconcilePage(marked, changed);
  assert.deepEqual(result.nodes['heading-1'], { ...marked['heading-1'], content: 'Use < & >' });
  assert.equal(sourceNodeAt(result.ranges, changed.indexOf('Use &lt;')), 'heading-1');
  assert.equal(result.nodes.CodeBlock, tree.CodeBlock);
  const copy = duplicateNodeInTree(result.nodes, 'CodeBlock', () => 'copy').nodes;
  assert.deepEqual(readCode(copy, 'copy'), readCode(tree, 'CodeBlock'));
  assert.equal(reconcilePage(copy, serializePage(copy).html).nodes, copy);
});

test('an unfinished standalone code block does not prevent editing the rest of the page', () => {
  const tree = addNodeToTree(INITIAL_NODES, 'root', 'CodeBlock', () => 'raw').nodes;
  const page = applyCode(tree, 'raw', { html: '<div><a href="&amp;', css: '', snippets: [] });
  const html = serializePage(page).html.replace('Nowa Wersja', 'Updated');
  const updated = reconcilePage(page, html).nodes;
  assert.equal(updated.raw, page.raw);
  assert.match(serializePage(updated).html, /Updated/);
});

test('inspector and inline style edits round trip without accumulating conflicting declarations', () => {
  const tree = setNodeCustomStyleCssInTree(INITIAL_NODES, 'heading-1', 'color: red;');
  const html = serializePage(tree).html;
  assert.match(html, /style="color: red;"/);
  const edited = reconcilePage(tree, html.replace('color: red;', 'color: blue;')).nodes;
  assert.equal(edited['heading-1'].customStyleCss, 'color: blue;');
  assert.equal(edited['heading-1'].htmlAttrs?.style, undefined);
  const pasted = reconcilePage(tree, '<h3 id="title" style="color: purple;">Hello</h3>').nodes;
  const id = pasted.root.children[0];
  const visual = setNodeCustomStyleCssInTree(pasted, id, 'color: orange;');
  assert.match(serializePage(visual).html, /style="color: orange;"/);
  assert.equal(visual[id].customStyleCss, undefined);
  const cleared = setNodeCustomStyleCssInTree(visual, id, '');
  assert.deepEqual(cleared[id].htmlAttrs, { id: 'title' });
});

test('pasted sections become editable, then canvas edits, reparenting, and undo update the same nodes', () => {
  const pasted = '<section><h1>Title</h1><form><input type="email" placeholder="Email"><button>Go</button></form></section>';
  const tree = reconcilePage(INITIAL_NODES, pasted).nodes;
  const section = tree[tree.root.children[0]];
  const [heading, form] = section.children;
  assert.equal(section.props.htmlTag, 'section');
  assert.equal(tree[heading].type, 'Heading');
  assert.equal(tree[heading].props.htmlTag, 'h1');
  assert.equal(tree[tree[form].children[0]].props.placeholder, 'Email');
  const visual = updateNodeInTree(tree, heading, 'content', 'New title');
  const source = serializePage(visual);
  assert.match(source.html, /New title/);
  const moved = reconcilePage(visual,
    `<main data-node-id="root"><form data-node-id="${form}"><h2 data-node-id="${heading}" class="accent">Moved</h2></form></main>`);
  assert.deepEqual(moved.nodes[form].children, [heading]);
  assert.equal(moved.nodes[heading].parentId, form);
  assert.equal(moved.nodes[heading].props.htmlTag, undefined);
  assert.equal(moved.nodes[heading].props.className, 'accent');
  assert.equal(moved.nodes[section.id], undefined);
  const state = commitHistory({ present: visual, past: [], future: [] }, moved.nodes);
  assert.equal(serializePage(undoHistory(state).present).html, source.html);
  assert.equal(redoHistory(undoHistory(state)).present, moved.nodes);
});

test('invalid, duplicate, nested root, unsafe and locked edits leave previous page intact', () => {
  const tree = { ...INITIAL_NODES, 'hero-1': { ...INITIAL_NODES['hero-1'], locked: true } };
  const original = serializePage(tree).html;
  for (const html of [
    original.replace('Nowa Wersja', 'Changed'),
    original.replace('data-node-id="btn-1"', 'data-node-id="text-1"'),
    '<section><div data-node-id="root"></div></section>', '<main>', '',
  ]) assert.throws(() => reconcilePage(tree, html), SourceError);
  for (const html of ['<script>alert(1)</script>', '<img src="javascript:run()">', '<button onclick="go()">Go</button>', '<p data-node-id="__proto__">X</p>']) {
    assert.throws(() => reconcilePage(INITIAL_NODES, html), SourceError);
  }
  assert.equal(serializePage(tree).html, original);
});

test('scoped page styles and JS survive structural changes and template restoration', () => {
  const tree = applyCode(INITIAL_NODES, 'root', { html: '', css: '', snippets: [
    { id: 'page', name: 'Init', enabled: true, source: 'console.log(root)' },
  ] });
  tree.root.props.pageCss = '#contact { color: green; }';
  const next = reconcilePage(tree, '<div data-node-id="root" data-studio-grid><a id="contact" href="#form">Write</a></div>').nodes;
  assert.equal(next.root.props.pageCss, tree.root.props.pageCss);
  assert.deepEqual(readCode(next, 'root'), readCode(tree, 'root'));
  const saved = createCustomPageTemplateFromCanvas(next, 'Contact')!;
  const restored = applyPageTemplateToTree(INITIAL_NODES, 'root', saved.root, 'replace');
  assert.equal(restored.nodes.root.props.pageCss, tree.root.props.pageCss);
  assert.deepEqual(restored.nodes.root.children, next.root.children);
});

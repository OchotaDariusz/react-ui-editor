import assert from 'node:assert/strict';
import test from 'node:test';
import { transformSync } from 'esbuild';
import type { NodesMap } from '../types/editor';
import { buildBootstrapPlainHtmlDocument } from './bootstrapSupport';
import { generateReactJSX } from './editorLogic';
import { generateHtmlExport } from './exportFormats';
import { buildConditionalPlainHtmlDocument, generateMuiReactJsxExport } from './materialSupport';
import { pageCssRules } from './pageRendering';

const page: NodesMap = {
  root: {
    type: 'Container', id: 'root', name: 'Page', parentId: null,
    props: { htmlTag: 'main', pageCss: 'h3 { color: red; }' },
    children: ['title', 'link', 'photo', 'field', 'action'],
  },
  title: {
    type: 'Heading', id: 'title', name: 'Title', parentId: 'root',
    props: { htmlTag: 'h3' }, content: 'A new title', children: [],
    htmlAttrs: { style: 'font-size: 30px; --custom: blue', id: 'intro' },
  },
  link: {
    type: 'Text', id: 'link', name: 'Contact', parentId: 'root', props: { htmlTag: 'a' },
    htmlAttrs: { href: '#contact', title: 'Link' }, content: 'Contact', children: [],
  },
  photo: {
    type: 'Image', id: 'photo', name: 'Photo', parentId: 'root', props: { src: 'new.jpg' },
    htmlAttrs: { src: 'old.jpg', alt: '' }, children: [],
  },
  field: {
    type: 'Input', id: 'field', name: 'Email', parentId: 'root',
    props: { placeholder: 'Work email' }, htmlAttrs: { type: 'email', placeholder: 'Old' }, children: [],
  },
  action: {
    type: 'Button', id: 'action', name: 'Submit', parentId: 'root',
    props: {}, htmlAttrs: { type: 'submit' }, content: 'Submit', children: [],
  },
};

test('all HTML formats keep author tags, page CSS and one copy of attributes', () => {
  const options = { nodes: page, themeVars: [], sharedThemeCss: '', bootstrapVersion: '5.2.3' as const };
  for (const html of [
    generateHtmlExport(page, [], undefined, { semanticHtml5: true }),
    buildBootstrapPlainHtmlDocument(options),
    buildConditionalPlainHtmlDocument(options),
  ]) {
    assert.match(html, /<main [^>]*data-node-id="root"/);
    assert.match(html, /<h3 [^>]*style="font-size: 30px; --custom: blue"/);
    assert.match(html, /<a [^>]*href="#contact"/);
    assert.ok(html.includes('@scope ([data-node-id="root"]) { h3 { color: red; } }'));
    assert.match(html, /<input [^>]*type="email"/);
    assert.match(html, /<button [^>]*type="submit"/);
    assert.match(html, /<img [^>]*alt=""/);
    assert.ok(!html.includes('old.jpg') && !html.includes('placeholder="Old"'));
    assert.ok(!html.includes('type="text"') && !html.includes('type="button"'));
  }
});

test('page styles survive JSX export even without scripts, and malformed CSS is excluded', () => {
  for (const jsx of [generateReactJSX(page), generateMuiReactJsxExport(page, [])]) {
    assert.match(jsx, /<h3 [^>]*style=\{\{"fontSize":"30px","--custom":"blue"\}\}/);
    assert.ok(jsx.includes('data-node-id="root"'));
    assert.ok(jsx.includes('@scope'));
    assert.ok(!jsx.includes('ref={codeRoot}'));
    transformSync(jsx, { loader: 'jsx', logLevel: 'silent' });
  }
  for (const pageCss of ['} body {color:red} .tail {', '</style><script>alert(1)</script>']) {
    assert.equal(pageCssRules({ root: { ...page.root, props: { pageCss } } }), '');
  }
});

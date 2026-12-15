import assert from 'node:assert/strict';
import test from 'node:test';
import { parseMarkup, SourceError, validatePageCss } from './pageSyntax.ts';

test('page parser decodes HTML while preserving the original selection ranges', () => {
  const html = '<section><h2 title="A &amp; B">Hi&nbsp;&#128075; &amp; everyone</h2>\n<!-- note --><input disabled name=email></section>';
  const [section] = parseMarkup(html);
  assert.ok(section.kind === 'element');
  const [heading, space, comment, input] = section.children;
  assert.ok(heading.kind === 'element' && input.kind === 'element');
  assert.equal(heading.attrs.title, 'A & B');
  assert.equal(html.slice(heading.innerFrom, heading.innerTo), 'Hi&nbsp;&#128075; &amp; everyone');
  assert.deepEqual(heading.children, [{
    kind: 'text', value: 'Hi\u00a0👋 & everyone', from: heading.innerFrom, to: heading.innerTo,
  }]);
  assert.ok(space.kind === 'text' && space.value === '\n');
  assert.ok(comment.kind === 'comment' && comment.value === ' note ');
  assert.deepEqual(input.attrs, { disabled: '', name: 'email' });
  assert.equal(html.slice(input.from, input.to), '<input disabled name=email>');
  assert.equal(input.innerFrom, input.innerTo);
});

test('document wrappers, raw text, and literal ampersands round-trip as distinct parts', () => {
  const [doc] = parseMarkup('<!DOCTYPE html><HTML><head><style>.x::after{content:"&amp;"}</style></head><body>A & B<script>if (a < b) fn("&amp;")</script></body></HTML>');
  assert.ok(doc.kind === 'element' && doc.tag === 'html');
  const [head, body] = doc.children;
  assert.ok(head.kind === 'element' && body.kind === 'element');
  const [style] = head.children;
  const [text, script] = body.children;
  assert.ok(style.kind === 'element' && script.kind === 'element');
  assert.ok(text.kind === 'text' && text.value === 'A & B');
  assert.ok(style.children[0].kind === 'text' && style.children[0].value.includes('&amp;'));
  assert.ok(script.children[0].kind === 'text' && script.children[0].value.includes('a < b'));
});

test('partial edits fail with a position instead of silently repairing the page', () => {
  for (const html of ['<div>', '<h2>open', '<div><span></div>', '</main>', '<p a=></p>', '<div><!--', '<', '<input TYPE="text" type="number">']) {
    assert.throws(() => parseMarkup(html), error =>
      error instanceof SourceError && error.offset >= 0 && error.offset <= html.length, html);
  }
});

test('style validation checks stylesheet boundaries without rejecting braces inside strings or comments', () => {
  validatePageCss('@media (width > 30rem) { .note::after { content: "}"; /* { */ color: var(--ink); } }');
  for (const css of ['.x { color: red', 'p {color: ;}', '} body { display: none; }', '/* unfinished', 'a{content:"</STYLE>"}']) {
    assert.throws(() => validatePageCss(css), SourceError, css);
  }
});

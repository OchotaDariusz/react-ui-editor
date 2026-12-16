import assert from 'node:assert/strict';
import test from 'node:test';
import { indexSite, type SiteFile } from './siteArchive';
import { appendPageStyles, createSitePage } from './siteCanvas';
import { prepareStyles, readStyleSource } from './styleImport';

const site = indexSite('local', new Map<string, SiteFile>([
  ['index.html', '<!doctype html><h1>Hi</h1>'],
  ['css/main.css', ''],
  ['images/logo.svg', '<svg/>'],
]));

test('DESIGN.md combines YAML tokens, explicit palette rows and CSS fences', () => {
  const result = readStyleSource('DESIGN.md', `---
colors:
  primary: "#153949"
  on-surface: "#123"
  background: "{colors.primary}"
typography:
  body:
    fontFamily: Inter
    fontWeight: 500
rounded:
  md: 8px
---
| Accent | #336699 |
- **Brand**: ` + '`#234567`' + `
~~~css
h1 {color: var(--color-primary)}
~~~
~~~js
alert("skip")
~~~`);
  assert.match(result, /--color-primary: #153949;/);
  assert.match(result, /--color-background: var\(--color-primary\)/);
  assert.match(result, /--color-accent: #336699/);
  assert.match(result, /--color-brand: #234567/);
  assert.match(result, /--radius-md: 8px/);
  assert.match(result, /font-weight: var\(--typography-body-font-weight\)/);
  assert.doesNotMatch(result, /alert|~~~|---/);
  assert.match(prepareStyles(result, site, ''), /:scope \{/);
});

test('style imports reject malformed CSS, unsafe markup, unsupported files and prose-only Markdown', () => {
  for (const text of ['div { color: ; }', '</style><script>alert()</script>', '@import "other.css";', '']) {
    assert.throws(() => prepareStyles(text, site, ''));
  }
  assert.throws(() => readStyleSource('DESIGN.md', 'Make it elegant.'));
  assert.throws(() => readStyleSource('unknown.js', 'h1 {color:red}'));
  assert.throws(() => readStyleSource('file.css', ' '));
});

test('CSS from the explorer resolves URLs from its original directory for both destinations', () => {
  const css = readStyleSource('main.CSS', ':root { --ink: blue; } body { background: url(../images/logo.svg) }');
  const resolved = prepareStyles(css, site, 'css/main.css', 'index.html');
  assert.match(resolved, /url\("images\/logo.svg"\)/);
  const builder = prepareStyles(css, site, 'css/main.css');
  assert.match(builder, /:scope \{ --ink: blue; \} :scope \{ background: url\("data:image\/svg\+xml;base64,/);
});

test('appending styles preserves original markup and the canvas history baseline', () => {
  const css = 'h1 { color: blue }';
  const full = '<!doctype html><html><head><link href="theme.css"></head><body onload="start()">Hi</body></html>';
  const updated = appendPageStyles(full, css);
  assert.equal(updated, full.replace('</head>', '<style>\n' + css + '\n</style>\n</head>'));
  assert.equal(appendPageStyles(updated, css), updated);
  const page = createSitePage(site, 'index.html');
  const nodes = structuredClone(page.initial);
  nodes.root.props.pageCss = css;
  assert.equal(page.archive(nodes).files.get('index.html'), '<!doctype html><style>\n' + css + '\n</style>\n<h1>Hi</h1>');
  assert.equal(page.archive(page.initial), site);
});

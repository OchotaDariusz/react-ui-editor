import assert from 'node:assert/strict';
import test from 'node:test';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { packSite, readSiteArchive, sitePath } from './siteArchive';
import { sitePreview } from './sitePreview';

function archive(files: Record<string, string>) {
  const entries = Object.entries(files).map(([name, text]) => [name, strToU8(text)]);
  return new File([zipSync(Object.fromEntries(entries))], 'example.zip');
}

test('ZIP finds the top index and resolves local paths from nested pages and CSS', async () => {
  const site = await readSiteArchive(archive({
    './dist/other/index.html': 'Other',
    './dist/about.htm': 'About',
    './dist/index.html': '<p>Home</p>',
    './dist/img/a b.png': 'image',
    '__MACOSX/._index.html': 'metadata',
  }));
  assert.equal(site.pages[0], 'dist/index.html');
  assert.equal(site.pages.length, 3);
  assert.equal(site.root, 'dist/');
  assert.equal(sitePath(site, 'dist/css/main.css', '../img/a%20b.png?v=1#icon'), 'dist/img/a b.png');
  assert.equal(sitePath(site, 'dist/other/index.html', '/img/a%20b.png'), 'dist/img/a b.png');
  assert.equal(sitePath(site, 'dist/other/index.html', '../'), 'dist/index.html');
  for (const url of ['//cdn.example.net/image', 'https://other.invalid/', 'data:,Hello', '#anchor', '%FF']) {
    assert.equal(sitePath(site, site.pages[0], url), undefined);
  }
  const output = unzipSync(packSite(site.files));
  assert.deepEqual(output['dist/index.html'], strToU8('<p>Home</p>'));
});

test('ZIP supports code-only workspaces and rejects ambiguous paths, traversal, and oversized file counts', async () => {
  assert.deepEqual((await readSiteArchive(archive({ 'page.css': 'p{}' }))).pages, []);
  for (const path of ['../page.html', '/index.html', 'folder/../index.html', 'C:\\index.html', 'folder/__proto__', './index.html']) {
    await assert.rejects(readSiteArchive(archive({ 'index.html': 'page', [path]: 'other' })), /ścieżka/);
  }
  const files = Object.fromEntries(Array.from({ length: 1501 }, (_, index) => [`${index}.html`, '']));
  await assert.rejects(readSiteArchive(archive(files)), /1500/);
  await assert.rejects(readSiteArchive(new File(['broken'], 'bad.zip')));
});

test('preview handles cyclic styles and missing files without changing the source', async () => {
  const html = '<link rel="stylesheet" href="a.css"><img src="missing.png"><p>One &amp; two</p>';
  const site = await readSiteArchive(archive({
    'index.html': html,
    'a.css': '@import "b.css";',
    'b.css': '@import url(a.css);',
  }));
  const preview = sitePreview(site, 'index.html', 'edit');
  assert.deepEqual(preview.warnings.sort(), ['a.css', 'missing.png']);
  assert.ok(preview.html.includes('data:text/css;base64,'));
  const selected = preview.selections.find(item => item.text === 'One & two')!;
  assert.equal(html.slice(selected.from, selected.to), 'One &amp; two');
  assert.deepEqual(site.files.get('index.html'), strToU8(html));
});

test('preview respects local base paths, inline styles and responsive image candidates', async () => {
  const site = await readSiteArchive(archive({
    'pages/about.html': `<base href="../assets/"><p style="background:url(pic.png)"></p>
      <img srcset="pic.png 1x, large.png 2x">`,
    'assets/pic.png': 'icon',
    'assets/large.png': 'large',
  }));
  const preview = sitePreview(site, site.pages[0], 'edit');
  assert.deepEqual(preview.warnings, []);
  assert.equal(preview.html.match(/data:image\/png;base64/g)?.length, 3);
});

test('single page embeds workspace resources and module imports without the preview runtime', async () => {
  const { embedWorkspacePage } = await import('./sitePreview');
  const site = await readSiteArchive(archive({
    'index.html': '<link rel="stylesheet" href="css/page.css"><img src="pic.svg"><script type="module" src="main.js"></script>',
    'css/page.css': 'body{background:url(../pic.svg)}',
    'pic.svg': '<svg/>',
    'main.js': 'import "./dep.js"',
    'dep.js': 'window.ready = true',
  }));
  const html = embedWorkspacePage(site, 'index.html');
  assert.match(html, /data:text\/css;base64/);
  assert.match(html, /data:image\/svg\+xml;base64/);
  assert.match(html, /"zip:dep.js":"data:text\/javascript;base64/);
  assert.doesNotMatch(html, /data-zip-layer|data-session|Content-Security-Policy/);
});

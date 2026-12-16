import assert from 'node:assert/strict';
import test from 'node:test';
import { indexSite, packSite, readSiteArchive, readSource, sourceLanguage, type SiteFile } from './siteArchive';
import { changeFiles, fileTree, readLocalFiles } from './siteFiles';

function example() {
  return indexSite('example', new Map<string, SiteFile>([
    ['index.html', `<link rel="stylesheet" href="styles/main.css">
<a href="pages/about.html#team">About</a>
<img src="/media/icon.png?v=7" srcset="media/icon.png 1x, media/large.png 2x">
<div style="background:url(media/icon.png)">media/icon.png</div>
<script type="module">import './js/app.js'</script>`],
    ['pages/about.html', '<a href="../index.html">Home</a>'],
    ['styles/main.css', '@import "base.css";a{background:url("../media/icon.png#logo")}'],
    ['styles/base.css', 'p{color:red}'],
    ['media/icon.png', new Uint8Array([0, 1, 255, 66])],
    ['media/large.png', new Uint8Array([3, 5])],
    ['js/app.js', `import '../lib/a.js';import('../lib/b.js');const label = 'lib/a.js';`],
    ['lib/a.js', 'export const a = 1'],
    ['lib/b.js', 'export const b = 2'],
  ]));
}

test('explicit empty folders, implicit folders and arbitrary files survive a ZIP round trip', async () => {
  const local = indexSite('docs', new Map([['src/a.ts', 'one'], ['src/nested/b.py', 'two']]));
  const { next } = changeFiles(local, { kind: 'add', entries: new Map([['empty/', '']]) });
  assert.deepEqual(fileTree(next.files).get(''), ['empty/', 'src/']);
  assert.deepEqual(fileTree(next.files).get('src/'), ['src/nested/', 'src/a.ts']);
  const result = changeFiles(next, { kind: 'remove', path: 'src/nested/b.py' }).next;
  const again = await readSiteArchive(new File([packSite(result.files)], 'local.zip'));
  assert.deepEqual(Array.from(again.files.keys()).sort(), ['empty/', 'src/a.ts', 'src/nested/']);
  assert.equal(readSource(again.files.get('src/a.ts')!), 'one');
  assert.equal(sourceLanguage('script.py', new TextEncoder().encode('print(1)')), 'text');
  assert.equal(sourceLanguage('binary.bin', new Uint8Array([13, 0, 127])), undefined);
});

test('moving an image folder updates CSS and HTML URLs without rewriting text or binaries', () => {
  const site = example();
  const { next } = changeFiles(site, { kind: 'move', path: 'media/', to: 'new files/' });
  const html = readSource(next.files.get('index.html')!);
  assert.match(html, /src="\/new%20files\/icon.png\?v=7"/);
  assert.match(html, /srcset="new%20files\/icon.png 1x, new%20files\/large.png 2x"/);
  assert.match(html, /style="background:url\(&quot;new%20files\/icon.png&quot;\)">media\/icon.png/);
  assert.match(readSource(next.files.get('styles/main.css')!), /url\("\.\.\/new%20files\/icon.png#logo"\)/);
  assert.equal(next.files.get('new files/icon.png'), site.files.get('media/icon.png'));
  assert.equal(next.files.get('js/app.js'), site.files.get('js/app.js'));
  assert.equal(site.files.has('new files/icon.png'), false);
});

test('moving source files fixes relative imports, page links and local CSS imports', () => {
  const site = example();
  const moved = changeFiles(site, { kind: 'move', path: 'pages/about.html', to: 'about.html' }).next;
  assert.deepEqual(moved.pages, ['index.html', 'about.html']);
  assert.match(readSource(moved.files.get('index.html')!), /href="about.html#team"/);
  assert.equal(moved.files.get('about.html'), '<a href="./index.html">Home</a>');
  const scripts = changeFiles(moved, { kind: 'move', path: 'lib/', to: 'js/deps/' }).next;
  assert.equal(scripts.files.get('js/app.js'), `import './deps/a.js';import("./deps/b.js");const label = 'lib/a.js';`);
  const css = changeFiles(scripts, { kind: 'move', path: 'styles/main.css', to: 'style.css' }).next;
  assert.match(readSource(css.files.get('style.css')!), /@import url\("styles\/base.css"\)/);
  assert.match(readSource(css.files.get('index.html')!), /href="style.css"/);
});

test('invalid file operations and batch collisions leave the original tree untouched', async () => {
  const site = example();
  const before = new Map(site.files);
  for (const to of ['media/sub/', 'styles/', 'lib/', '../up/', 'index.html/', 'a//b/', 'x\\y/', '__proto__/', '/absolute/', '']) {
    assert.throws(() => changeFiles(site, { kind: 'move', path: 'media/', to }), to);
  }
  assert.throws(() => changeFiles(site, { kind: 'add', entries: new Map([['one', 'a'], ['media', 'b']]) }));
  assert.throws(() => changeFiles(site, { kind: 'add', entries: new Map([['index.html/child.js', '']]) }));
  await assert.rejects(readLocalFiles([new File([], 'a.txt'), new File([], 'a.txt')]));
  assert.deepEqual(site.files, before);
});

test('recursive removal is restricted to the requested folder and updates available pages', () => {
  const site = indexSite('repo', new Map([['src/a.html', 'a'], ['src/sub/b.htm', 'b'], ['src2/app.js', 'c']]));
  const { next } = changeFiles(site, { kind: 'remove', path: 'src/' });
  assert.deepEqual(Array.from(next.files.keys()), ['src2/app.js']);
  assert.deepEqual(next.pages, []);
  const added = changeFiles(next, { kind: 'add', entries: new Map([['index.html', 'Hello']]) }).next;
  assert.deepEqual(added.pages, ['index.html']);
});

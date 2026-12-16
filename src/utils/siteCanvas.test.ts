import assert from 'node:assert/strict';
import test from 'node:test';
import { duplicateNodeInTree, insertNewNodeAtTarget, moveNodeRelativeToTarget, updateNodeInTree } from './editorLogic';
import { setNodeHtmlAttrInTree } from './elementMetadata';
import { readSource, type SiteArchive } from './siteArchive';
import { createSitePage } from './siteCanvas';

const entry = 'demo/pages/about.html';
const icon = 'demo/images/a b.png';
function fixture(html: string) {
  const site: SiteArchive = {
    name: 'site.zip', root: 'demo/', pages: [entry],
    files: new Map([
      [entry, new TextEncoder().encode(html)],
      [icon, new Uint8Array([0, 5, 120, 255])],
    ]),
  };
  return { site, page: createSitePage(site, entry) };
}

test('canvas patches only changed text and attributes, keeping original scripts, comments and assets', () => {
  const html = `<!DOCTYPE html>
<html lang="pl"><head><style>.hero { color: red }</style><script src="main.js"></script></head>
<body class='light'>
  <main><h1 CLASS='hero' onclick="go()">Tea &amp; coffee <em>today</em> only</h1>
    <!-- hero image --><img src='../images/a%20b.png?v=7' alt='Cup' />
  </main>
  <script>function go(){ window.alert("tea") }</script>
</body></html>`;
  const { page, site } = fixture(html);
  const { initial } = page;
  assert.equal(page.archive(initial), site);
  const [main] = initial.root.children;
  const [title] = initial[main].children;
  let nodes = updateNodeInTree(initial, title, 'content', 'Rolls & <cakes> ');
  nodes = updateNodeInTree(nodes, title, 'className', 'tea "cake"', true);
  nodes = updateNodeInTree(nodes, title, 'zipText1', ' & tomorrow', true);
  const output = page.archive(nodes);
  assert.equal(readSource(output.files.get(entry)!), html.replace("CLASS='hero'", 'class="tea &quot;cake&quot;"')
    .replace('Tea &amp; coffee ', 'Rolls &amp; &lt;cakes&gt; ').replace(' only', ' &amp; tomorrow'));
  assert.equal(output.files.get(icon), site.files.get(icon));
  const preview = page.preview(nodes);
  assert.match(preview, /script-src 'none'/);
  assert.doesNotMatch(preview, /onclick=|src="main.js"/);
  assert.match(preview, /src="data:image\/png;base64,/);
  assert.equal(page.imageSource('../images/a%20b.png?v=7'), '../images/a%20b.png');
  assert.equal(page.archive(initial), site);
});

test('moving and duplicating nested sections preserves non-editable children and nested references', () => {
  const item = '<article><a href="#go"><img src="/images/a%20b.png"></a><template>test</template></article>';
  const { page } = fixture(`<section>${item}</section><footer></footer>`);
  const [section, footer] = page.initial.root.children;
  const [article] = page.initial[section].children;
  const moved = moveNodeRelativeToTarget(page.initial, article, footer, 'inside');
  assert.equal(page.archive(moved).files.get(entry), `<section></section><footer>${item}</footer>`);
  const duplicate = duplicateNodeInTree(moved, article);
  assert.equal(page.archive(duplicate.nodes).files.get(entry), `<section></section><footer>${item}${item}</footer>`);
});

test('an implied body leaves the doctype, head and closing html in place', () => {
  const head = '<!doctype html><html><head><base href="../images/"><title>Test</title></head>';
  const { page, site } = fixture(head + '<p>Hello</p></html>');
  assert.equal(page.archive(page.initial), site);
  const styled = setNodeHtmlAttrInTree(page.initial, 'root', 'style', 'color:green');
  assert.equal(page.archive(styled).files.get(entry), head + '<body style="color:green"><p>Hello</p></body></html>');
  assert.match(page.preview(styled), /<title>Test<\/title><\/head><body [^>]*data-node-id="root"/);
  assert.equal(page.images[0].src, 'a%20b.png');
});

test('optional closing tags do not swallow the end of the document', () => {
  for (const html of ['<p>one<p>two', '<html><body><p>one<p>two</body></html>', '<ul><li>one<li>two</ul>']) {
    const { page, site } = fixture(html);
    assert.equal(page.archive(page.initial), site);
    const second = Object.values(page.initial).find(node => node.content === 'two')!;
    const changed = updateNodeInTree(page.initial, second.id, 'content', '2');
    assert.equal(page.archive(changed).files.get(entry), html.replace('two', '2'));
  }
});

test('inserting a layer leaves inline scripts after the elements they use', () => {
  const section = '<section><button id="submit">OK</button><script>bind("submit")</script><div>End</div></section>';
  const { page } = fixture(section);
  const [parent] = page.initial.root.children;
  const [button] = page.initial[parent].children;
  const { nodes, createdId } = insertNewNodeAtTarget(page.initial, 'Button', button, 'before');
  nodes[createdId!].props = {};
  nodes[createdId!].content = 'Back';
  assert.equal(page.archive(nodes).files.get(entry), section.replace('<section>', '<section><button>Back</button>'));
});

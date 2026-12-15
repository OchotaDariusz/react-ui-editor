import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import type { NodesMap } from '../types/editor';
import {
  applyCode, codeMarkup, nodeSelector, readCode, runtimeSource, scriptEntries,
  SNIPPET_PRESETS, withRuntime, type ScriptSnippet,
} from './codeWorkspace';
import { commitHistory, redoHistory, undoHistory } from './editorHistory';
import {
  createSavedProjectRecord, parseImportedProjectJson, serializeProjectToFileContent,
} from './projectStorage';

function snippet(name: string, source: string, enabled = true): ScriptSnippet {
  return { id: name, name, source, enabled };
}

function page(scripts: ScriptSnippet[] = []): NodesMap {
  return {
    root: {
      id: 'root', name: 'Page', type: 'Container', parentId: null,
      props: { codeSnippets: JSON.stringify(scripts) }, children: ['block'],
    },
    block: {
      id: 'block', name: 'Block', type: 'CodeBlock', parentId: 'root',
      props: {}, children: [],
    },
  };
}

function run(nodes: NodesMap) {
  const targets = new Map([
    [nodeSelector('root'), new EventTarget()],
    [nodeSelector('block'), new EventTarget()],
  ]);
  const events = new EventTarget();
  const messages: { name: string; level: string; message: string; session: string }[] = [];
  const callbacks = new Set<() => void>();
  const schedule = (callback: () => void) => {
    callbacks.add(callback);
    return callback;
  };
  const cancel = (callback: () => void) => callbacks.delete(callback);
  runInNewContext(runtimeSource(nodes, 'current-session'), {
    document: { querySelector: (selector: string) => targets.get(selector) },
    addEventListener: events.addEventListener.bind(events),
    parent: { postMessage: (data: typeof messages[number]) => messages.push(data) },
    setTimeout: schedule, setInterval: schedule, clearTimeout: cancel, clearInterval: cancel,
  });
  return { messages, callbacks, events, block: targets.get(nodeSelector('block'))! };
}

test('one application preserves page and block scripts through undo, redo and project files', () => {
  const nodes = page([snippet('Page', 'console.info("ready")')]);
  const draft = {
    html: '<button>Click</button>', css: 'button { color: red }',
    snippets: [snippet('First', 'console.log(root)'), snippet('Paused', 'throw 1', false)],
  };
  const changed = commitHistory({ present: nodes, past: [], future: [] },
    tree => applyCode(tree, 'block', draft));
  assert.equal(undoHistory(changed).present, nodes);
  const restored = redoHistory(undoHistory(changed)).present;
  const record = createSavedProjectRecord({
    name: 'Example', nodes: restored, themeVars: [], sharedThemeCss: '',
    seoMeta: { title: '', description: '', canonicalUrl: '' }, enableMd2: false,
    enableMd3: false, tailwindVersion: 'v4', bootstrapVersion: '5.2.3',
  });
  const loaded = parseImportedProjectJson(serializeProjectToFileContent(record));
  assert.ok(loaded);
  assert.deepEqual(readCode(loaded.nodes, 'block'), draft);
  assert.deepEqual(readCode(loaded.nodes, 'root'), readCode(nodes, 'root'));
  assert.deepEqual(readCode(nodes, 'block'), { html: '', css: '', snippets: [] });
  assert.equal(applyCode(nodes, 'missing', draft), nodes);
});

test('standalone source keeps authored script delimiters and replacement patterns inert', () => {
  const payload = '</script><script>window.injected = true</script>$&$1$\'';
  const nodes = page([snippet('Markup', 'console.log(' + JSON.stringify(payload) + ')')]);
  const output = withRuntime('<html><body>İ</body></html>', nodes, 'session');
  assert.equal(output.match(/<\/script>/gi)?.length, 1);
  assert.ok(output.endsWith('</script></body></html>'));
  assert.equal(run(nodes).messages[0].message, payload);
  const markup = codeMarkup('block', { codeCss: 'div { content: "</style>" }' });
  assert.equal(markup.match(/<\/style>/gi)?.length, 1);
  assert.ok(markup.includes('@scope ([data-node-id="block"])'));
  assert.equal(withRuntime('<body></body>', page()), '<body></body>');
});

test('page and block snippets run in order, ignore disabled scripts and exclude hidden branches', () => {
  const nodes = applyCode(page([snippet('Page', 'console.log("start")')]), 'block', {
    html: '', css: '', snippets: [
      snippet('First', 'root.value = 42; console.info(root.value)'),
      snippet('Disabled', 'throw new Error()', false),
      snippet('Last', 'console.log(root.value, typeof process)'),
    ],
  });
  const { messages } = run(nodes);
  assert.deepEqual(messages.map(line => [line.name, line.message]), [
    ['Page', 'start'], ['First', '42'], ['Last', '42 undefined'],
  ]);
  assert.ok(messages.every(line => line.session === 'current-session'));
  nodes.block.hidden = true;
  assert.deepEqual(scriptEntries(nodes).map(entry => entry.id), ['root']);
});

test('syntax errors and rejected promises report the originating snippet and allow later scripts', async () => {
  const { messages } = run(page([
    snippet('Broken', 'const ;'), snippet('Async', 'return Promise.reject(new Error("demo"))'),
    snippet('Later', 'console.log("ok")'),
  ]));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(messages.map(line => [line.name, line.level]), [
    ['Broken', 'error'], ['Later', 'log'], ['Async', 'error'],
  ]);
  assert.match(messages[2].message, /demo/);
});

test('teardown removes handlers, cancels timers and calls all disposers only once', () => {
  const nodes = applyCode(page(), 'block', {
    html: '', css: '', snippets: [snippet('Interaction', `
      on(root, 'click', () => console.log('click'));
      timeout(() => console.log('timeout'), 10);
      interval(() => console.log('interval'), 20);
      cleanup(() => console.log('clean'));
      return () => console.log('last');
    `)],
  });
  const { events, block, messages, callbacks } = run(nodes);
  block.dispatchEvent(new Event('click'));
  callbacks.forEach(callback => callback());
  events.dispatchEvent(new Event('pagehide'));
  events.dispatchEvent(new Event('pagehide'));
  block.dispatchEvent(new Event('click'));
  assert.equal(callbacks.size, 0);
  assert.deepEqual(messages.map(line => line.message), ['click', 'timeout', 'interval', 'last', 'clean']);
});

test('all presets mount without setup errors and Counter responds to the block button', () => {
  const snippets = SNIPPET_PRESETS.map(preset => snippet(preset.name, preset.source));
  const button = Object.assign(new EventTarget(), { textContent: '' });
  const block = {
    querySelectorAll: () => [],
    querySelector: (selector: string) => selector === 'button' ? button : null,
  };
  const output: string[] = [];
  runInNewContext(runtimeSource(page(snippets)), {
    document: { querySelector: () => block },
    addEventListener: () => {},
    console: {
      log: (name: string, message: string) => output.push(name + ' ' + message),
      error: (name: string, message: string) => assert.fail(name + ' ' + message),
    },
  });
  button.dispatchEvent(new Event('click'));
  button.dispatchEvent(new Event('click'));
  assert.equal(button.textContent, 'Clicked 2 times');
  assert.deepEqual(output, ['Counter Count 1', 'Counter Count 2']);
});

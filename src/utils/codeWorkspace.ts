import type { NodesMap } from '../types/editor';
import { SNIPPET_RUNTIME } from './snippetRuntimeSource';

export interface ScriptSnippet {
  id: string;
  name: string;
  source: string;
  enabled: boolean;
}

export interface CodeDraft {
  html: string;
  css: string;
  snippets: ScriptSnippet[];
}

export function readSnippets(value?: string): ScriptSnippet[] {
  try {
    const data: unknown = JSON.parse(value || '[]');
    return Array.isArray(data) ? data.filter((s): s is ScriptSnippet =>
      Boolean(s && typeof s.id === 'string' && typeof s.name === 'string' &&
        typeof s.source === 'string' && typeof s.enabled === 'boolean')
    ) : [];
  } catch {
    return [];
  }
}

export function readCode(nodes: NodesMap, id: string): CodeDraft {
  const props = nodes[id]?.props;
  return {
    html: typeof props?.codeHtml === 'string' ? props.codeHtml : '',
    css: typeof props?.codeCss === 'string' ? props.codeCss : '',
    snippets: readSnippets(props?.codeSnippets),
  };
}

export function applyCode(nodes: NodesMap, id: string, draft: CodeDraft): NodesMap {
  const node = nodes[id];
  if (!node || (id !== 'root' && node.type !== 'CodeBlock') || node.locked) return nodes;
  const props = { ...node.props, codeSnippets: JSON.stringify(draft.snippets) };
  if (node.type === 'CodeBlock') {
    Object.assign(props, { codeHtml: draft.html, codeCss: draft.css });
  }
  return { ...nodes, [id]: { ...node, props } };
}

export const scriptJson = (value: unknown) =>
  JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

export const nodeSelector = (id: string) => {
  const escaped = id.replace(/["\\\x00-\x1f\x7f]/g, c => '\\' + c.charCodeAt(0).toString(16) + ' ');
  return `[data-node-id="${escaped}"]`;
};

export const codeStyles = (id: string, css: string) => `@scope (${nodeSelector(id)}) { ${css} }`;

export const hasCode = (nodes: NodesMap) =>
  Object.values(nodes).some(node => node.type === 'CodeBlock') || readSnippets(nodes.root?.props.codeSnippets).length > 0;

export function codeMarkup(id: string, props: Record<string, string | undefined>) {
  const css = typeof props.codeCss === 'string' ? props.codeCss : '';
  const style = css ? `<style>${codeStyles(id, css).replace(/<\/style/gi, '<\\/style')}</style>` : '';
  return style + (typeof props.codeHtml === 'string' ? props.codeHtml : '');
}

interface ScriptEntry { id: string; snippets: ScriptSnippet[] }

export function scriptEntries(nodes: NodesMap): ScriptEntry[] {
  const result: ScriptEntry[] = [];
  const visited = new Set<string>();
  function visit(id: string) {
    const node = nodes[id];
    if (!node || (node.hidden && id !== 'root') || visited.has(id)) return;
    visited.add(id);
    if (id === 'root' || node.type === 'CodeBlock') {
      const snippets = readSnippets(node.props.codeSnippets).filter(snippet => snippet.enabled);
      if (snippets.length) result.push({ id, snippets });
    }
    node.children.forEach(visit);
  }
  visit('root');
  return result;
}

const withSelectors = (entries: ScriptEntry[]) =>
  entries.map(({ id, snippets }) => ({ selector: nodeSelector(id), snippets }));

const browserConsole = '(name, level, message) => console[level](name, message)';

export function reactCodeEffect(nodes: NodesMap) {
  if (!hasCode(nodes)) return '';
  const entries = withSelectors(scriptEntries(nodes));
  const ref = 'const codeRoot = React.useRef(null);\n';
  if (!entries.length) return ref;
  return ref + `React.useEffect(() => {
    if (!codeRoot.current) return;
    return (${SNIPPET_RUNTIME})(${scriptJson(entries)}, codeRoot.current, ${browserConsole});
  }, []);\n`;
}

export function runtimeSource(nodes: NodesMap, session?: string): string {
  const entries = withSelectors(scriptEntries(nodes));
  if (!entries.length && !session) return '';
  const report = session ?
    `(name, level, message) => parent.postMessage({kind: 'studio-console', session: ${scriptJson(session)}, name, level, message}, '*')`
    : browserConsole;
  const diagnostics = session ? `
    const sourceName = value => {
      const match = /studio-snippet\\/([^\\s/]+?)\\.js(?:[:\\s]|$)/.exec(String(value));
      if (!match) return 'Runtime';
      try { return decodeURIComponent(match[1]); } catch { return 'Runtime'; }
    };
    addEventListener('error', event => report(sourceName(event.filename || event.error?.stack), 'error', event.message));
    addEventListener('unhandledrejection', event => report(sourceName(event.reason?.stack), 'error', String(event.reason)));` : '';
  return `(() => {
    const report = ${report};
    ${diagnostics}
    const stop = (${SNIPPET_RUNTIME})(${scriptJson(entries)}, document, report);
    addEventListener('pagehide', event => { if (!event.persisted) stop(); });
  })();`;
}

export function withRuntime(documentHtml: string, nodes: NodesMap, session?: string) {
  const source = runtimeSource(nodes, session);
  if (!source) return documentHtml;
  const offset = documentHtml.search(/<\/body>\s*(?:<\/html>)?\s*$/i);
  const script = '<script>' + source + '</script>';
  return offset < 0 ? documentHtml + script : documentHtml.slice(0, offset) + script + documentHtml.slice(offset);
}

export const SNIPPET_PRESETS = [
  {
    name: 'Accordion',
    source: `for (const button of root.querySelectorAll('[data-accordion]')) {
  const panel = root.querySelector(button.dataset.accordion);
  if (!panel) continue;
  on(button, 'click', () => {
    panel.hidden = !panel.hidden;
    button.setAttribute('aria-expanded', String(!panel.hidden));
  });
}`,
  },
  {
    name: 'Tabs',
    source: `const tabs = root.querySelectorAll('[data-tab]');
const panels = root.querySelectorAll('[data-panel]');
for (const button of tabs) {
  on(button, 'click', () => {
    panels.forEach(panel => panel.hidden = panel.id !== button.dataset.tab);
    tabs.forEach(tab => tab.setAttribute('aria-selected', String(tab === button)));
  });
}`,
  },
  {
    name: 'Modal',
    source: `const dialog = root.querySelector('dialog');
on(root.querySelector('[data-open-modal]'), 'click', () => dialog?.showModal());
on(root.querySelector('[data-close-modal]'), 'click', () => dialog?.close());`,
  },
  {
    name: 'Mobile navigation',
    source: `const button = root.querySelector('[data-menu-toggle]');
const menu = root.querySelector('[data-menu]');
on(button, 'click', () => {
  if (!menu) return;
  menu.hidden = !menu.hidden;
  button.setAttribute('aria-expanded', String(!menu.hidden));
});`,
  },
  {
    name: 'Dismissible alert',
    source: `for (const button of root.querySelectorAll('[data-dismiss]')) {
  on(button, 'click', () => button.closest('[role=alert]')?.remove());
}`,
  },
  {
    name: 'Counter',
    source: `const button = root.querySelector('button');
let count = 0;
on(button, 'click', () => {
  count += 1;
  button.textContent = 'Clicked ' + count + ' times';
  console.log('Count', count);
});`,
  },
  {
    name: 'Form validation',
    source: `for (const form of root.querySelectorAll('form')) {
  on(form, 'submit', event => {
    event.preventDefault();
    if (form.reportValidity()) {
      console.log('Valid form', Object.fromEntries(new FormData(form)));
    }
  });
}`,
  },
  {
    name: 'Scroll to section',
    source: `for (const button of root.querySelectorAll('[data-scroll-to]')) {
  on(button, 'click', () => {
    const target = root.querySelector(button.dataset.scrollTo);
    target?.scrollIntoView({ behavior: 'smooth' });
  });
}`,
  },
];

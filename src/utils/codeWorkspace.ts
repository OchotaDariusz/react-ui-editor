import type { NodesMap } from '../types/editor';

export interface ScriptSnippet { id: string; name: string; source: string; enabled: boolean }
export interface CodeDraft { html: string; css: string; snippets: ScriptSnippet[] }
export function readSnippets(value?: string): ScriptSnippet[] {
  try {
    const data: unknown = JSON.parse(value || '[]');
    return Array.isArray(data) ? data.filter((s): s is ScriptSnippet => Boolean(s && typeof s.id === 'string' && typeof s.name === 'string' && typeof s.source === 'string' && typeof s.enabled === 'boolean')) : [];
  } catch { return []; }
}
export const readCode = (nodes: NodesMap, id: string): CodeDraft => ({ html: nodes[id]?.props.codeHtml || '', css: nodes[id]?.props.codeCss || '', snippets: readSnippets(nodes[id]?.props.codeSnippets) });
export function applyCode(nodes: NodesMap, id: string, draft: CodeDraft): NodesMap {
  if (!nodes[id] || nodes[id].locked) return nodes;
  return { ...nodes, [id]: { ...nodes[id], props: { ...nodes[id].props, codeHtml: draft.html, codeCss: draft.css, codeSnippets: JSON.stringify(draft.snippets) } } };
}
export const scriptJson = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
export const nodeSelector = (id: string) => `[data-node-id=${JSON.stringify(id)}]`;
export const codeStyles = (id: string, css: string) => `@scope (${nodeSelector(id)}) { ${css} }`;
export const hasCode = (nodes: NodesMap) => Object.values(nodes).some(n => n.type === 'CodeBlock' || readSnippets(n.props.codeSnippets).length > 0);
export const codeMarkup = (id: string, props: Record<string, string | undefined>) => `<style>${codeStyles(id, props.codeCss || '').replace(/<\/style/gi, '<\\/style')}</style>${props.codeHtml || ''}`;
export const reactCodeEffect = (nodes: NodesMap) => hasCode(nodes) ? `const codeRoot = React.useRef(null);\nReact.useEffect(() => { const element = codeRoot.current; if (!element) return; return (${startScripts.toString()})(${scriptJson(scriptEntries(nodes))}, { querySelector: selector => element.matches(selector) ? element : element.querySelector(selector) }, (name, level, message) => console[level === 'error' ? 'error' : 'log'](name, message)); }, []);\n` : '';
export const scriptEntries = (nodes: NodesMap) => Object.values(nodes).filter(n => n.id === 'root' || n.type === 'CodeBlock').map(n => ({ id: n.id, snippets: readSnippets(n.props.codeSnippets) }));

// This function is serialized into the isolated preview and exported documents.
// Keep it self-contained; nothing from the editor environment is captured.
export function startScripts(entries: { id: string; snippets: ScriptSnippet[] }[], host: ParentNode, report: (name: string, level: string, message: string) => void = () => {}) {
  const cleanups: (() => void)[] = [];
  let stopped = false;
  for (const entry of entries) {
    const root = host.querySelector(`[data-node-id=${JSON.stringify(entry.id)}]`);
    if (!root) continue;
    for (const snippet of entry.snippets.filter(s => s.enabled)) {
      const log = (level: string, args: unknown[]) => report(snippet.name, level, args.map(a => { try { return typeof a === 'string' ? a : JSON.stringify(a); } catch { return String(a); } }).join(' '));
      const guard = (fn: (...args: any[]) => any) => (...args: any[]) => { if (!stopped) { try { const result = fn(...args); if (result?.catch) result.catch((e: unknown) => log('error', [String(e)])); } catch (e) { log('error', [String(e)]); } } };
      const cleanup = (fn: () => void) => { if (typeof fn === 'function') { if (stopped) fn(); else cleanups.push(fn); } };
      const on = (target: EventTarget | null, event: string, fn: EventListener, options?: AddEventListenerOptions) => { if (!target) return; const listener = guard(fn); target.addEventListener(event, listener, options); cleanup(() => target.removeEventListener(event, listener, options)); };
      const timeout = (fn: () => void, ms: number) => { const id = setTimeout(guard(fn), ms); cleanup(() => clearTimeout(id)); return id; };
      const interval = (fn: () => void, ms: number) => { const id = setInterval(guard(fn), ms); cleanup(() => clearInterval(id)); return id; };
      const logger = Object.fromEntries(['log', 'info', 'warn', 'error', 'debug'].map(level => [level, (...args: unknown[]) => log(level, args)]));
      guard(() => {
        const result = new Function('root', 'on', 'timeout', 'interval', 'cleanup', 'console', snippet.source)(root, on, timeout, interval, cleanup, logger);
        if (typeof result === 'function') cleanup(result);
        return result;
      })();
    }
  }
  return () => { stopped = true; cleanups.reverse().forEach(fn => { try { fn(); } catch (e) { report('Cleanup', 'error', String(e)); } }); };
}
export function runtimeSource(nodes: NodesMap, session?: string): string {
  const report = session ? `(name,level,message)=>parent.postMessage({kind:'studio-console',session:${scriptJson(session)},name,level,message},'*')` : `(name,level,message)=>console[level === 'error' ? 'error' : 'log'](name, message)`;
  return `const report=${report};addEventListener('error',e=>report('Runtime','error',e.message));addEventListener('unhandledrejection',e=>report('Runtime','error',String(e.reason)));const stop=(${startScripts.toString()})(${scriptJson(scriptEntries(nodes))},document,report);addEventListener('pagehide',stop,{once:true});`;
}
export function withRuntime(documentHtml: string, nodes: NodesMap, session?: string) {
  return documentHtml.replace('</body>', `<script>${runtimeSource(nodes, session)}</script></body>`);
}
export const SNIPPET_PRESETS = [
  { name: 'Accordion', source: "root.querySelectorAll('[data-accordion]').forEach(button => on(button, 'click', () => { const panel = root.querySelector(button.dataset.accordion); if (panel) { panel.hidden = !panel.hidden; button.setAttribute('aria-expanded', String(!panel.hidden)); } }));" },
  { name: 'Tabs', source: "root.querySelectorAll('[data-tab]').forEach(button => on(button, 'click', () => { root.querySelectorAll('[data-panel]').forEach(panel => panel.hidden = panel.id !== button.dataset.tab); root.querySelectorAll('[data-tab]').forEach(tab => tab.setAttribute('aria-selected', String(tab === button))); }));" },
  { name: 'Modal', source: "on(root.querySelector('[data-open-modal]'), 'click', () => root.querySelector('dialog')?.showModal());\non(root.querySelector('[data-close-modal]'), 'click', () => root.querySelector('dialog')?.close());" },
  { name: 'Mobile navigation', source: "const button = root.querySelector('[data-menu-toggle]');\nconst menu = root.querySelector('[data-menu]');\non(button, 'click', () => { if (menu) { menu.hidden = !menu.hidden; button.setAttribute('aria-expanded', String(!menu.hidden)); } });" },
  { name: 'Dismissible alert', source: "root.querySelectorAll('[data-dismiss]').forEach(button => on(button, 'click', () => button.closest('[role=alert]')?.remove()));" },
  { name: 'Counter', source: "let count = 0;\non(root.querySelector('button'), 'click', () => { root.querySelector('button').textContent = `Clicked ${++count} times`; console.log('Count', count); });" },
  { name: 'Form validation', source: "root.querySelectorAll('form').forEach(form => on(form, 'submit', event => { event.preventDefault(); if (form.reportValidity()) console.log('Valid form', Object.fromEntries(new FormData(form))); }));" },
  { name: 'Scroll to section', source: "root.querySelectorAll('[data-scroll-to]').forEach(button => on(button, 'click', () => root.querySelector(button.dataset.scrollTo)?.scrollIntoView({ behavior: 'smooth' })));" },
];

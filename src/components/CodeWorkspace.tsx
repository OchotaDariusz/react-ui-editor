import { lazy, Suspense, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Bookmark, Check, Code2, Copy, Monitor, Play, Plus, Square, Terminal, Trash2, X } from 'lucide-react';
import type { NodesMap } from '../types/editor';
import { isNodeLockedInTree } from '../utils/alignAndLock';
import { applyCode, readCode, readSnippets, nodeSelector, SNIPPET_PRESETS, withRuntime, type CodeDraft, type ScriptSnippet } from '../utils/codeWorkspace';
import { generateHtmlExport } from '../utils/exportFormats';
import './codeWorkspace.css';

const SourceEditor = lazy(() => import('./SourceEditor'));
const STORAGE = 'studio-personal-snippets-v1';
type Language = 'html' | 'css' | 'js';
type ConsoleLine = { level: string; name: string; message: string };

interface WorkspaceProps {
  nodes: NodesMap;
  selectedId: string;
  open: boolean;
  onClose: () => void;
  onDraftChange: (hasDraft: boolean) => void;
  onApply: (id: string, draft: CodeDraft) => void;
  onAddBlock: () => void;
  pageScriptsOnly: boolean;
  onOpenPageSource: () => void;
  renderPreview?: (nodes: NodesMap) => string;
}

const freshSnippet = (name = 'New snippet', source = '// root is this block or the page root.\n') => ({
  id: crypto.randomUUID(), name, source, enabled: true,
});
const defaultPreview = (nodes: NodesMap) => generateHtmlExport(nodes, [], undefined, { includeScripts: false });
const initialLibrary = () => {
  try { return readSnippets(localStorage.getItem(STORAGE) || ''); }
  catch { return []; }
};

export default function CodeWorkspace({ nodes, selectedId, open, onClose, onDraftChange, onApply, onAddBlock, pageScriptsOnly, onOpenPageSource, renderPreview = defaultPreview }: WorkspaceProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const splitter = useRef<HTMLDivElement>(null);
  const [targetId, setTargetId] = useState('root');
  const [drafts, setDrafts] = useState<Record<string, Partial<CodeDraft>>>({});
  const [language, setLanguage] = useState<Language>('js');
  const [snippetId, setSnippetId] = useState('');
  const [saved, setSaved] = useState(initialLibrary);
  const [notice, setNotice] = useState('');
  const [run, setRun] = useState<{ session: string; html: string } | null>(null);
  const [logs, setLogs] = useState<ConsoleLine[]>([]);
  const [split, setSplit] = useState(50);
  const [pane, setPane] = useState<'library' | 'source' | 'preview'>('source');

  const target = nodes[targetId] ? targetId : 'root';
  const committed = useMemo(() => readCode(nodes, target), [nodes, target]);
  const draft = { ...committed, ...drafts[target] };
  const dirty = Boolean(drafts[target]);
  const pendingTargets = Object.keys(drafts).filter(id => id !== target && nodes[id]);
  const hasDraft = dirty || pendingTargets.length > 0;
  useEffect(() => onDraftChange(hasDraft), [hasDraft, onDraftChange]);
  const locked = isNodeLockedInTree(nodes, target) || Boolean(nodes[target]?.locked);
  const snippet = draft.snippets.find(s => s.id === snippetId) ?? draft.snippets[0];
  const tab = target === 'root' ? 'js' : language;

  function chooseTarget(id: string) {
    setTargetId(id);
    setLanguage(id === 'root' ? 'js' : 'html');
    setSnippetId('');
    setPane('source');
    setNotice('');
    setRun(null);
    setLogs([]);
  }

  const selectedBlock = nodes[selectedId]?.type === 'CodeBlock' ? selectedId : 'root';
  useLayoutEffect(() => {
    if (open) chooseTarget(pageScriptsOnly ? 'root' : selectedBlock);
    else setRun(null);
  }, [open, selectedBlock, pageScriptsOnly]);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element || !open) return;
    element.showModal();
    return () => { if (element.open) element.close(); };
  }, [open]);

  useEffect(() => {
    const syncLibrary = (e: StorageEvent) => { if (e.key === STORAGE || e.key === null) setSaved(initialLibrary()); };
    window.addEventListener('storage', syncLibrary);
    return () => window.removeEventListener('storage', syncLibrary);
  }, []);

  useLayoutEffect(() => {
    if (!open || !run) return;
    function receive(event: MessageEvent) {
      const data = event.data;
      if (!data || event.source !== frame.current?.contentWindow || data.kind !== 'studio-console' || data.session !== run?.session) return;
      if (typeof data.name !== 'string' || typeof data.level !== 'string' || typeof data.message !== 'string') return;
      const line = { name: data.name.slice(0, 100), level: data.level.slice(0, 10), message: data.message.slice(0, 4000) };
      setLogs(lines => [...lines.slice(-199), line]);
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [open, run]);

  function update(patch: Partial<CodeDraft>) {
    if (locked) return;
    setNotice('');
    setDrafts(current => {
      const next = { ...current };
      // Only retain edited fields so a snippet draft can't undo a later page HTML edit.
      const edited = { ...current[target], ...patch };
      if (edited.html === committed.html) delete edited.html;
      if (edited.css === committed.css) delete edited.css;
      if (edited.snippets && JSON.stringify(edited.snippets) === JSON.stringify(committed.snippets)) delete edited.snippets;
      if (!Object.keys(edited).length) delete next[target];
      else next[target] = edited;
      return next;
    });
  }

  function discard() {
    setDrafts(current => { const next = { ...current }; delete next[target]; return next; });
    setNotice('');
  }

  function apply() {
    if (locked || !dirty) return;
    onApply(target, draft);
    discard();
    setNotice('Changes applied. Use builder undo to revert.');
  }

  function editSnippet(patch: Partial<ScriptSnippet>) {
    update({ snippets: draft.snippets.map(item => item.id === snippet?.id ? { ...item, ...patch } : item) });
  }

  function showSnippet(id: string) {
    setSnippetId(id);
    setLanguage('js');
    setPane('source');
  }

  function insert(name?: string, source?: string) {
    const item = freshSnippet(name, source);
    update({ snippets: [...draft.snippets, item] });
    showSnippet(item.id);
  }

  function move(index: number, step: number) {
    const items = [...draft.snippets];
    const [item] = items.splice(index, 1);
    items.splice(index + step, 0, item);
    update({ snippets: items });
  }

  function saveLibrary(next: ScriptSnippet[]) {
    try {
      localStorage.setItem(STORAGE, JSON.stringify(next));
      setSaved(next);
      setNotice('Personal snippet library updated.');
    } catch { setNotice('Could not save your library. Check available browser storage.'); }
  }

  async function copySelector() {
    const selector = nodeSelector(selectedId);
    try { await navigator.clipboard.writeText(selector); setNotice('Selected element selector copied.'); }
    catch { setNotice(selector); }
  }

  const previewNodes = useMemo(() => Object.entries(drafts).reduce(
    (tree, [id, value]) => nodes[id] && !isNodeLockedInTree(nodes, id)
      ? applyCode(tree, id, { ...readCode(tree, id), ...value }) : tree,
    nodes,
  ), [nodes, drafts]);
  const deferredNodes = useDeferredValue(previewNodes);
  const passiveHtml = useMemo(() => open && !run ? renderPreview(deferredNodes) : '', [open, run, renderPreview, deferredNodes]);

  function runPreview() {
    const session = crypto.randomUUID();
    setLogs([]);
    setRun({ session, html: withRuntime(renderPreview(previewNodes), previewNodes, session) });
    setPane('preview');
  }

  const clampSplit = (value: number) => setSplit(Math.max(25, Math.min(75, value)));
  const resizeAt = (x: number) => {
    const rect = splitter.current?.getBoundingClientRect();
    if (rect?.width) clampSplit(Math.round(100 * (x - rect.left) / rect.width));
  };

  if (!open) return null;
  return <dialog ref={dialog} className="code-workspace" aria-labelledby="code-workspace-title"
    onCancel={e => { e.preventDefault(); onClose(); }}
    onKeyDown={event => event.stopPropagation()}
    onKeyDownCapture={event => {
      if (!event.ctrlKey && !event.metaKey) return;
      const key = event.key.toLowerCase();
      if (key !== 's' && key !== 'enter') return;
      event.preventDefault();
      event.stopPropagation();
      if (key === 's') apply();
      else runPreview();
    }}>
    <div className="cw-layout">
      <header className="cw-header">
        <h2 id="code-workspace-title"><Code2 size={20} />Code &amp; scripts</h2>
        <select aria-label="Code target" value={target} onChange={e => chooseTarget(e.target.value)}>
          <option value="root">Page scripts{drafts.root ? ' •' : ''}</option>
          {Object.values(nodes).filter(node => node.type === 'CodeBlock').map(node => (
            <option key={node.id} value={node.id}>{node.name}{drafts[node.id] ? ' •' : ''}</option>
          ))}
        </select>
        <button onClick={onAddBlock}><Plus />Code block</button>
        <button onClick={onOpenPageSource}><Code2 />Page source</button>
        <div className="cw-actions">
          <button disabled={!dirty || locked} onClick={apply} title="Apply changes (Ctrl/Cmd+S)"><Check />Apply</button>
          <button disabled={!dirty} onClick={discard}>Discard</button>
          <button className="cw-primary" onClick={runPreview} title="Run draft (Ctrl/Cmd+Enter)"><Play />Run</button>
          <button disabled={!run} onClick={() => setRun(null)}><Square />Stop</button>
          <button aria-label="Close" title="Close workspace" onClick={onClose}><X /></button>
        </div>
      </header>
      <nav className="cw-mobile-nav" aria-label="Workspace panes">
        {(['library', 'source', 'preview'] as const).map(p => <button key={p} aria-pressed={p === pane} onClick={() => setPane(p)}>{p === 'library' ? 'Snippets' : p === 'source' ? 'Editor' : 'Preview'}</button>)}
      </nav>
      <div className="cw-body" data-pane={pane}>
        <aside className="cw-library">
          <div className="cw-section-title"><h3>Scripts in order</h3><button aria-label="Add snippet" disabled={locked} onClick={() => insert()}><Plus /></button></div>
          <ol className="cw-scripts">
            {draft.snippets.map((s, i) => <li key={s.id} data-selected={tab === 'js' && s.id === snippet?.id}>
              <div className="cw-snippet-title">
                <input type="checkbox" disabled={locked} aria-label={`Enable ${s.name}`} checked={s.enabled} onChange={e => update({ snippets: draft.snippets.map(v => v.id === s.id ? { ...v, enabled: e.target.checked } : v) })} />
                <button title={s.name} onClick={() => showSnippet(s.id)}>{s.name || 'Untitled script'}</button>
              </div>
              <div className="cw-row-tools">
                <button aria-label={`Move ${s.name} up`} title="Move up" disabled={locked || i === 0} onClick={() => move(i, -1)}><ArrowUp /></button>
                <button aria-label={`Move ${s.name} down`} title="Move down" disabled={locked || i === draft.snippets.length - 1} onClick={() => move(i, 1)}><ArrowDown /></button>
                <button aria-label={`Duplicate ${s.name}`} title="Duplicate" disabled={locked} onClick={() => insert(`${s.name} copy`, s.source)}><Copy /></button>
                <button aria-label={`Delete ${s.name}`} title="Delete snippet" disabled={locked} onClick={() => update({ snippets: draft.snippets.filter(item => item.id !== s.id) })}><Trash2 /></button>
              </div>
            </li>)}
          </ol>
          <label className="cw-presets">Add a preset
            <select aria-label="Snippet preset" value="" disabled={locked} onChange={e => { const preset = SNIPPET_PRESETS.find(p => p.name === e.target.value); if (preset) insert(preset.name, preset.source); }}>
              <option value="">Choose behavior…</option>{SNIPPET_PRESETS.map(p => <option key={p.name}>{p.name}</option>)}
            </select>
          </label>
          <h3>Personal library</h3>
          {saved.length === 0 && <p>Save a snippet from the editor to reuse it across projects.</p>}
          {saved.map(s => <div key={s.id} className="cw-library-item">
            <button disabled={locked} title="Insert a copy" onClick={() => insert(s.name, s.source)}><Bookmark />{s.name || 'Untitled script'}</button>
            <button aria-label={`Delete saved ${s.name}`} onClick={() => saveLibrary(saved.filter(v => v.id !== s.id))}><X /></button>
          </div>)}
          <button className="cw-copy" onClick={copySelector}><Copy />Copy selected selector</button>
        </aside>
        <div className="cw-split" ref={splitter} style={{ gridTemplateColumns: `minmax(0, ${split}fr) 8px minmax(0, ${100 - split}fr)` }}>
          <section className="cw-source" aria-label="Source editor">
            <div className="cw-languages" role="group" aria-label="Editor language">
              {(target === 'root' ? ['js'] as const : ['html', 'css', 'js'] as const).map(t => <button key={t} aria-pressed={tab === t} onClick={() => setLanguage(t)}>{t.toUpperCase()}</button>)}
            </div>
            {tab === 'js' && snippet && <div className="cw-name">
              <input aria-label="Snippet name" readOnly={locked} value={snippet.name} placeholder="Untitled script" onChange={e => editSnippet({ name: e.target.value })} />
              <button onClick={() => saveLibrary([...saved, freshSnippet(snippet.name, snippet.source)])}><Bookmark />Save snippet</button>
            </div>}
            {tab === 'js' && !snippet ? <div className="cw-empty">
              <Code2 size={28} /><h3>No JavaScript yet</h3><p>Add a script for this {target === 'root' ? 'page' : 'block'}, or start from a preset.</p>
              <button onClick={() => insert()} disabled={locked}><Plus />Add snippet</button>
            </div> : <div className="cw-editor"><Suspense fallback={<p>Loading editor…</p>}>
              <SourceEditor key={`${target}:${tab}:${tab === 'js' ? snippet?.id : ''}:${locked}`} language={tab} readOnly={locked} value={tab === 'js' ? snippet?.source || '' : draft[tab]} onChange={value => tab === 'js' ? editSnippet({ source: value }) : update({ [tab]: value })} />
            </Suspense></div>}
            {tab === 'js' && <details className="cw-helpers"><summary>Script helpers</summary><p><code>root</code> is the selected block or page. Use <code>on(target, event, handler)</code> for listeners, <code>timeout(fn, ms)</code> and <code>interval(fn, ms)</code> for timers, and <code>cleanup(fn)</code> to release resources.</p></details>}
          </section>
          <div className="cw-divider" role="separator" aria-label="Editor width" aria-orientation="vertical" aria-valuenow={split} aria-valuemin={25} aria-valuemax={75} tabIndex={0}
            onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); }}
            onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) resizeAt(e.clientX); }}
            onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); clampSplit(split + (e.key === 'ArrowLeft' ? -5 : 5)); } }} />
          <section className="cw-preview" aria-label="Preview and console">
            <div className="cw-preview-title"><Monitor /><h3>Preview</h3><span data-running={Boolean(run)}>{run ? 'Running snapshot' : 'Static preview'}</span></div>
            <iframe key={run?.session || 'static'} ref={frame} title="Code preview" sandbox={run ? 'allow-scripts' : ''} srcDoc={run?.html ?? passiveHtml} />
            <div className="cw-console-title"><Terminal /><h3>Console</h3><button onClick={() => setLogs([])} disabled={!logs.length}>Clear</button></div>
            <div className="cw-console" role="log" aria-label="Script console">
              {logs.length ? logs.map((line, i) => <div key={i} data-level={line.level}>[{line.name}] {line.level}: {line.message}</div>) : <span>Run to inspect script output.</span>}
            </div>
          </section>
        </div>
      </div>
      <footer className="cw-status" role="status">
        <span>{locked ? 'Locked' : dirty ? 'Unapplied draft' : 'Applied'}</span>
        {notice || (dirty ? 'Apply to include these changes in saves and exports.' : '')}
        {pendingTargets.length > 0 && <span>{pendingTargets.length} other {pendingTargets.length === 1 ? 'draft' : 'drafts'}</span>}
      </footer>
    </div>
  </dialog>;
}

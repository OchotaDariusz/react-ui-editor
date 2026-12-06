import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { NodesMap } from '../types/editor';
import { applyCode, readCode, readSnippets, nodeSelector, SNIPPET_PRESETS, withRuntime, type CodeDraft, type ScriptSnippet } from '../utils/codeWorkspace';
import { generateHtmlExport } from '../utils/exportFormats';

const SourceEditor = lazy(() => import('./SourceEditor'));
const STORAGE = 'studio-personal-snippets-v1';
const fresh = (name = 'New snippet', source = '// root is this block, or the page root.\n// Helpers: on(target, event, handler), timeout, interval, cleanup\n') => ({ id: crypto.randomUUID(), name, source, enabled: true });
const button = 'px-3 py-1.5 rounded border border-slate-300 hover:bg-slate-100 disabled:opacity-40 text-xs';

export default function CodeWorkspace({ nodes, selectedId, open, onClose, onApply, onAddBlock }: { nodes: NodesMap; selectedId: string; open: boolean; onClose: () => void; onApply: (id: string, draft: CodeDraft) => void; onAddBlock: () => void }) {
  const [target, setTarget] = useState('root');
  const [drafts, setDrafts] = useState<Record<string, CodeDraft>>({});
  const [tab, setTab] = useState<'html' | 'css' | 'js'>('js');
  const [snippetId, setSnippetId] = useState('');
  const [saved, setSaved] = useState<ScriptSnippet[]>(() => { try { return readSnippets(localStorage.getItem(STORAGE) || ''); } catch { return []; } });
  const [message, setMessage] = useState('');
  const [run, setRun] = useState<{ session: string; html: string } | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => { if (open) { setTarget(nodes[selectedId]?.type === 'CodeBlock' ? selectedId : 'root'); setTab(nodes[selectedId]?.type === 'CodeBlock' ? 'html' : 'js'); } else setRun(null); }, [open, selectedId]);
  useEffect(() => { if (!nodes[target]) { setTarget('root'); setRun(null); } }, [nodes, target]);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      const data = event.data;
      if (!run || event.source !== frame.current?.contentWindow || data?.session !== run.session || data?.kind !== 'studio-console' || typeof data.message !== 'string') return;
      setLogs(lines => [...lines.slice(-199), `[${String(data.name).slice(0, 100)}] ${String(data.level)}: ${data.message.slice(0, 4000)}`]);
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [run]);
  const draft = drafts[target] || readCode(nodes, target);
  const dirty = JSON.stringify(draft) !== JSON.stringify(readCode(nodes, target));
  const snippet = draft.snippets.find(s => s.id === snippetId) || draft.snippets[0];
  const update = (patch: Partial<CodeDraft>) => setDrafts(current => ({ ...current, [target]: { ...draft, ...patch } }));
  const editSnippet = (patch: Partial<ScriptSnippet>) => update({ snippets: draft.snippets.map(s => s.id === snippet?.id ? { ...s, ...patch } : s) });
  const insert = (name?: string, source?: string) => { const item = fresh(name, source); update({ snippets: [...draft.snippets, item] }); setSnippetId(item.id); setTab('js'); };
  const discard = () => setDrafts(current => { const next = { ...current }; delete next[target]; return next; });
  const previewNodes = applyCode(nodes, target, draft);
  const passiveHtml = generateHtmlExport(previewNodes, [], undefined, { includeScripts: false });
  const saveLibrary = (items: ScriptSnippet[]) => { try { localStorage.setItem(STORAGE, JSON.stringify(items)); setSaved(items); setMessage('Snippet library saved locally.'); } catch { setMessage('Unable to save snippet library: local storage is full or unavailable.'); } };
  return <div hidden={!open} className="fixed inset-3 z-[100] bg-white text-slate-900 rounded-xl shadow-2xl border border-slate-300 overflow-hidden" role="dialog" aria-modal="true" aria-label="Code and scripts workspace" onKeyDown={event => event.stopPropagation()}>
    <div className="h-full flex flex-col">
      <header className="flex flex-wrap items-center gap-2 p-3 border-b bg-slate-50">
        <strong className="mr-3">Code & scripts</strong>
        <select aria-label="Code target" className={button} value={target} onChange={e => { setTarget(e.target.value); setTab(e.target.value === 'root' ? 'js' : 'html'); }}>
          <option value="root">Page scripts</option>{Object.values(nodes).filter(n => n.type === 'CodeBlock').map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
        </select>
        <button className={button} onClick={onAddBlock}>+ Code block</button>
        <span className="text-xs text-slate-500 mr-auto">{dirty ? 'Unapplied draft' : 'Applied'} · {run ? 'Running snapshot' : 'Scripts stopped'}</span>
        <button className={button} disabled={!dirty || nodes[target]?.locked} onClick={() => { onApply(target, draft); discard(); setMessage('Applied as one undo step.'); }}>Apply</button>
        <button className={button} disabled={!drafts[target]} onClick={discard}>Discard</button>
        <button className={`${button} bg-blue-600 !text-white`} onClick={() => { const session = crypto.randomUUID(); setLogs([]); setRun({ session, html: withRuntime(passiveHtml, previewNodes, session) }); }}>Run</button>
        <button className={button} disabled={!run} onClick={() => setRun(null)}>Stop</button>
        <button className={button} onClick={onClose}>Close</button>
      </header>
      <div className="flex flex-1 min-h-0 overflow-auto">
        <aside className="w-56 shrink-0 border-r p-3 overflow-auto space-y-3">
          <div className="flex justify-between items-center"><strong className="text-xs uppercase">Scripts · ordered</strong><button className={button} onClick={() => insert()}>+</button></div>
          {draft.snippets.map((s, index) => <div key={s.id} className={`p-2 border rounded ${s.id === snippet?.id && tab === 'js' ? 'border-blue-500 bg-blue-50' : 'border-slate-200'}`}>
            <div className="flex gap-2"><input type="checkbox" aria-label={`Enable ${s.name}`} checked={s.enabled} onChange={e => update({ snippets: draft.snippets.map(item => item.id === s.id ? { ...item, enabled: e.target.checked } : item) })} /><button className="text-xs truncate" onClick={() => { setSnippetId(s.id); setTab('js'); }}>{s.name}</button></div>
            <div className="flex gap-2 mt-2 text-xs"><button disabled={index === 0} aria-label={`Move ${s.name} up`} onClick={() => { const list = [...draft.snippets]; [list[index - 1], list[index]] = [list[index], list[index - 1]]; update({ snippets: list }); }}>↑</button><button disabled={index === draft.snippets.length - 1} aria-label={`Move ${s.name} down`} onClick={() => { const list = [...draft.snippets]; [list[index + 1], list[index]] = [list[index], list[index + 1]]; update({ snippets: list }); }}>↓</button><button onClick={() => insert(`${s.name} copy`, s.source)}>Copy</button><button onClick={() => update({ snippets: draft.snippets.filter(item => item.id !== s.id) })}>Delete</button></div>
          </div>)}
          <label className="block text-xs font-semibold">Add a preset<select aria-label="Snippet preset" className={`${button} w-full mt-2`} value="" onChange={e => { const preset = SNIPPET_PRESETS[Number(e.target.value)]; if (preset) insert(preset.name, preset.source); }}><option value="">Choose behavior…</option>{SNIPPET_PRESETS.map((p, i) => <option key={p.name} value={i}>{p.name}</option>)}</select></label>
          <strong className="block text-xs uppercase">Personal library</strong>
          {saved.map(s => <div key={s.id} className="flex gap-1 text-xs"><button className="text-left flex-1 text-blue-700" onClick={() => insert(s.name, s.source)}>{s.name}</button><button aria-label={`Delete saved ${s.name}`} onClick={() => saveLibrary(saved.filter(item => item.id !== s.id))}>×</button></div>)}
          <p className="text-xs text-slate-500">Insert creates an independent copy. Use root to find elements, on() for events, timeout()/interval() for timers, cleanup() for teardown.</p>
          <button className={`${button} w-full`} onClick={async () => { try { await navigator.clipboard.writeText(nodeSelector(selectedId)); setMessage('Selected element selector copied.'); } catch { setMessage(nodeSelector(selectedId)); } }}>Copy selected selector</button>
        </aside>
        <section className="flex flex-col min-h-0 min-w-[280px] w-1/2 border-r overflow-hidden" style={{ resize: 'horizontal', maxWidth: '75%' }}>
          <nav className="flex gap-2 p-2 border-b">{(['html', 'css', 'js'] as const).filter(t => target !== 'root' || t === 'js').map(t => <button key={t} className={`${button} ${tab === t ? 'bg-blue-100' : ''}`} onClick={() => setTab(t)}>{t.toUpperCase()}</button>)}</nav>
          {tab === 'js' && snippet && <div className="flex gap-2 p-2 border-b"><input aria-label="Snippet name" value={snippet.name} className="min-w-0 flex-1 border rounded px-2 text-sm" onChange={e => editSnippet({ name: e.target.value })} /><button className={button} onClick={() => saveLibrary([...saved, fresh(snippet.name, snippet.source)])}>Save snippet</button></div>}
          <div className="flex-1 min-h-0">{tab === 'js' && !snippet ? <div className="p-6 text-sm text-slate-500">Add a snippet or choose a preset to start.</div> : <Suspense fallback={<p className="p-4">Loading editor…</p>}><SourceEditor key={`${target}:${tab}:${tab === 'js' ? snippet?.id : ''}`} language={tab} value={tab === 'js' ? snippet?.source || '' : draft[tab]} onChange={value => tab === 'js' ? editSnippet({ source: value }) : update({ [tab]: value })} /></Suspense>}</div>
          <div className="p-2 text-xs border-t text-slate-500">Ctrl/Cmd+F to search · Changes stay in your draft until Apply.</div>
        </section>
        <section className="flex-1 min-w-[250px] flex flex-col min-h-0 bg-slate-100">
          <div className="p-2 border-b text-xs font-semibold">{run ? 'Interactive preview · press Run to refresh' : 'Static preview · scripts disabled'}</div>
          {open && <iframe ref={frame} key={run?.session || 'static'} title="Code preview" sandbox={run ? 'allow-scripts' : ''} srcDoc={run?.html || passiveHtml} className="bg-white w-full flex-1 border-0" />}
          <div className="h-36 overflow-auto bg-slate-950 text-slate-200 text-xs font-mono p-3" aria-label="Script console" role="log"><button className="float-right text-slate-400" onClick={() => setLogs([])}>Clear</button>{logs.length ? logs.map((line, i) => <div key={i} className={line.includes('error:') ? 'text-red-300' : ''}>{line}</div>) : 'Console output appears here after Run.'}</div>
        </section>
      </div>
      <footer className="px-3 py-2 border-t text-xs text-slate-500" role="status">{message || 'Drafts are kept while this workspace is open in the app. Apply to include them in project saves and exports.'}</footer>
    </div>
  </div>;
}

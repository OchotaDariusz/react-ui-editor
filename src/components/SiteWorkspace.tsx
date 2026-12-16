import type { SiteWorkspaceModel } from '../hooks/useSiteWorkspace';
import { WorkspaceExplorer } from './WorkspaceExplorer';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Download, FileArchive, MousePointer2, Maximize2, Minimize2, Play, RotateCcw, Square, X } from 'lucide-react';
import { fileUrl, mediaType, readSource, sourceLanguage, sitePath, type SiteFile } from '../utils/siteArchive';
import { sitePreview, type SiteSelection } from '../utils/sitePreview';
import { escapeHtmlText } from '../utils/escaping';
import SourceEditor from './SourceEditor';
import './codeWorkspace.css';
import './siteWorkspace.css';

interface Props {
  workspace: SiteWorkspaceModel;
  onOpenCanvas: () => void;
}

export default function SiteWorkspace({ workspace, onOpenCanvas }: Props) {
  const { site, original, active, page, dirty, error, setError, download, close } = workspace;
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [running, setRunning] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [pane, setPane] = useState<'library' | 'source' | 'preview'>('source');
  const [selection, setSelection] = useState<SiteSelection>();
  const [text, setText] = useState('');
  const [preview, setPreview] = useState<ReturnType<typeof sitePreview>>();
  const [previewError, setPreviewError] = useState('');
  const content = site.files.get(active)!;
  const mime = mediaType(active);
  const language = useMemo(() => sourceLanguage(active, content), [active, content]);
  const zip = /\.zip$/i.test(site.name);
  const source = useMemo(() => language ? readSource(content) : '', [language, content]);
  const image = useMemo(() => mime.startsWith('image/') ? fileUrl(content, mime) : '', [mime, content]);

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  useEffect(() => {
    if (!page) return;
    // Don't recreate the document on every keystroke or run code as it is typed.
    const timer = setTimeout(() => {
      try {
        setPreview(sitePreview(site, page, running ? 'run' : 'edit'));
        setPreviewError('');
      } catch (reason) {
        setPreview(undefined);
        setPreviewError(reason instanceof Error ? reason.message : 'Błąd podglądu.');
      }
    }, running ? 0 : 240);
    return () => clearTimeout(timer);
  }, [site, page, running]);

  useLayoutEffect(() => {
    // Never use offsets or script messages from a previous document during debounce.
    if (!preview || preview.site !== site || preview.page !== page || preview.run !== running) return;
    const { nonce, selections, base } = preview;
    function receive(event: MessageEvent) {
      if (event.source !== frame.current?.contentWindow || event.data?.session !== nonce) return;
      const { reference, navigate, index } = event.data;
      if (running) {
        if (typeof reference === 'string' && event.ports[0]) {
          const path = sitePath(site, base, reference);
          const data = path ? site.files.get(path) : undefined;
          event.ports[0].postMessage(path && data !== undefined ? { data, mime: mediaType(path) } : null);
          event.ports[0].close();
        } else if (typeof navigate === 'string') {
          const path = sitePath(site, base, navigate);
          if (path && site.pages.includes(path)) {
            workspace.openFile(path);
          } else {
            setError('Nie znaleziono strony w obszarze roboczym.');
          }
        }
        return;
      }
      if (!Number.isInteger(index)) return;
      const item = selections[index];
      if (!item) return;
      workspace.openFile(page);
      setSelection(item);
      setText(item.text ?? '');
      setExpanded(false);
      setPane('source');
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [preview, running, page, site, workspace]);

  function resetPreview() {
    setRunning(false);
    setPreview(undefined);
    setSelection(undefined);
    setPreviewError('');
  }

  function openFile(path: string) {
    if (site.pages.includes(path) && path !== page) resetPreview();
    setSelection(undefined);
    workspace.openFile(path);
    setPane('source');
    setExpanded(false);
  }

  function update(path: string, value: SiteFile) {
    setSelection(undefined);
    if (running) resetPreview();
    workspace.update(path, value);
  }

  function editCanvas() {
    try {
      workspace.begin();
      onOpenCanvas();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Nie można otworzyć strony na płótnie.');
    }
  }

  return (
    <dialog ref={dialog} className="code-workspace zip-workspace" aria-label={zip ? 'Edytor ZIP' : 'Edytor plików'}
      onCancel={event => { event.preventDefault(); close(); }}
      onKeyDown={event => {
        event.stopPropagation();
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
          event.preventDefault();
          download();
        }
      }}>
      <div className="cw-layout">
        <header className="cw-header">
          <h2><FileArchive size={18} />{site.name}</h2>
          <select aria-label="Strona HTML" value={page} disabled={!page} onChange={event => openFile(event.target.value)}>
            {!page && <option value="">Brak strony HTML</option>}
            {site.pages.map(path => <option key={path}>{path}</option>)}
          </select>
          <div className="cw-actions">
            <button type="button" onClick={editCanvas} disabled={!page} data-testid="zip-edit-canvas">
              <MousePointer2 />Edytuj na płótnie
            </button>
            <button type="button" aria-pressed={running} disabled={!page} data-testid="zip-run" onClick={() => {
              setPreview(undefined);
              setSelection(undefined);
              setRunning(!running);
              setPane('preview');
            }}>{running ? <><Square />Zatrzymaj JS</> : <><Play />Uruchom JS</>}</button>
            <button type="button" className="cw-primary" data-testid="zip-download" onClick={() => download()}><Download />Pobierz ZIP</button>
            <button type="button" onClick={close} aria-label={zip ? 'Zamknij edytor ZIP' : 'Zamknij edytor plików'}><X /></button>
          </div>
        </header>
        <nav className="cw-mobile-nav">
          <button aria-pressed={pane === 'library'} onClick={() => setPane('library')}>Pliki</button>
          <button aria-pressed={pane === 'source'} onClick={() => setPane('source')}>Kod</button>
          <button aria-pressed={pane === 'preview'} onClick={() => setPane('preview')}>Podgląd</button>
        </nav>
        <div className="cw-body" data-has-page={Boolean(page)} data-pane={pane} data-expanded={expanded}>
          <aside className="cw-library">
            <WorkspaceExplorer workspace={workspace} onOpen={openFile} onChanged={focus => {
              resetPreview();
              if (focus) setPane('source');
              setExpanded(false);
            }} />
          </aside>
          <section className="cw-source">
            <div className="cw-name">
              <strong title={active}>{active || 'Wybierz plik'}</strong>
              {active && <button type="button" title="Pobierz plik" onClick={() => workspace.downloadFile(active)}><Download /></button>}
              <button type="button" title="Przywróć oryginalny plik" aria-label="Przywróć oryginalny plik"
                disabled={!original.files.has(active) || content === original.files.get(active)} onClick={() => {
                  if (window.confirm('Przywrócić oryginalną wersję tego pliku?')) update(active, original.files.get(active)!);
                }}><RotateCcw /></button>
            </div>
            {workspace.canUndoStyle && <div className="cw-name" role="status">
              Dodano style do strony
              <button type="button" onClick={() => { resetPreview(); workspace.undoStyle(); }}>Cofnij import</button>
            </div>}
            {selection?.text !== undefined && (
              <form className="cw-name" onSubmit={event => {
                event.preventDefault();
                update(active, source.slice(0, selection.from) + escapeHtmlText(text) + source.slice(selection.to));
              }}>
                <input aria-label="Tekst elementu" value={text} onChange={event => setText(event.target.value)} />
                <button type="submit">Zmień tekst</button>
              </form>
            )}
            {image && <div className="zip-image">
              <img src={image} alt={active} />
              <label>Zastąp obraz ({mime})
                <input type="file" accept={mime} onChange={async event => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (!file) return;
                  if (file.type !== mime || file.size > 64 * 1024 * 1024) {
                    setError('Wybierz obraz tego samego typu do 64 MB.');
                    return;
                  }
                  try { update(active, new Uint8Array(await file.arrayBuffer())); }
                  catch { setError('Nie można odczytać obrazu.'); }
                }} />
              </label>
            </div>}
            {language ? (
              <div className="cw-editor">
                <SourceEditor key={active} language={language} value={source} readOnly={false}
                  onChange={value => update(active, value)} reveal={selection} />
              </div>
            ) : !image && <p className="cw-empty">{active ? 'Ten plik zostanie zachowany w ZIP.' : 'Wybierz lub utwórz plik w eksploratorze.'}</p>}
          </section>
          <section className="cw-preview">
            {!page && <p className="cw-empty">Dodaj stronę HTML, aby wyświetlić podgląd i edytować na płótnie.</p>}
            {page && <>
              <div className="cw-preview-title">
                <h3>Podgląd</h3>
                <span>{running ? 'JS działa w izolacji' : 'Kliknij element, aby edytować HTML'}</span>
                <button type="button" aria-label="Powiększ podgląd" aria-pressed={expanded} onClick={() => setExpanded(!expanded)}>
                  {expanded ? <Minimize2 /> : <Maximize2 />}
                </button>
              </div>
              {preview && <iframe key={preview.nonce} ref={frame} sandbox="allow-scripts" referrerPolicy="no-referrer"
                title={zip ? 'Podgląd ZIP' : 'Podgląd strony'} srcDoc={preview.html} />}
              {previewError && <p className="cw-empty" role="alert">{previewError}</p>}
              {preview && preview.warnings.length > 0 && <details className="cw-helpers">
                <summary>Brakujące lub zewnętrzne zasoby ({preview.warnings.length})</summary>
                {preview.warnings.map(item => <p key={item}>{item}</p>)}
              </details>}
            </>}
          </section>
        </div>
        <footer className="cw-status" role="status">
          {error ? <strong role="alert">{error}</strong> : <>
            {dirty && <span>Zmiany do pobrania</span>}
            Zmiany pozostają w tej karcie. Pobierz plik lub ZIP, aby je zachować. Uruchamiaj tylko zaufane skrypty.
          </>}
        </footer>
      </div>
    </dialog>
  );
}

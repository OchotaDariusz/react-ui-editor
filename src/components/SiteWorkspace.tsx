import type { SiteCanvasOptions } from '../hooks/useSiteCanvas';
import { createSitePage } from '../utils/siteCanvas';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Download, FileArchive, MousePointer2, Maximize2, Minimize2, Play, RotateCcw, Square, X } from 'lucide-react';
import { fileUrl, mediaType, packSite, readSource, sourceLanguage, sitePath, type SiteArchive, type SiteFile } from '../utils/siteArchive';
import { sitePreview, type SiteSelection } from '../utils/sitePreview';
import { escapeHtmlText } from '../utils/escaping';
import SourceEditor from './SourceEditor';
import './codeWorkspace.css';
import './siteWorkspace.css';

interface Props extends SiteCanvasOptions {
  archive: SiteArchive;
  onClose: () => void;
}

export default function SiteWorkspace({ archive, onClose, canvasOpen, onOpenCanvas }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [site, setSite] = useState(archive);
  const [saved, setSaved] = useState(archive);
  const [page, setPage] = useState(archive.pages[0]);
  const [active, setActive] = useState(page);
  const [running, setRunning] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [pane, setPane] = useState<'library' | 'source' | 'preview'>('source');
  const [error, setError] = useState('');
  const [selection, setSelection] = useState<SiteSelection>();
  const [text, setText] = useState('');
  const [preview, setPreview] = useState<ReturnType<typeof sitePreview>>();
  const [previewError, setPreviewError] = useState('');
  const files = useMemo(() => Array.from(archive.files.keys()).sort(), [archive]);
  const content = site.files.get(active)!;
  const mime = mediaType(active);
  const language = sourceLanguage(active);
  const source = useMemo(() => language ? readSource(content) : '', [language, content]);
  const image = useMemo(() => mime.startsWith('image/') ? fileUrl(content, mime) : '', [mime, content]);
  const dirty = saved !== site;

  useLayoutEffect(() => {
    if (canvasOpen) return;
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, [canvasOpen]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  useEffect(() => {
    if (canvasOpen) return;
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
  }, [site, page, running, canvasOpen]);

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
            setPage(path);
            setActive(path);
          } else {
            setError('Nie znaleziono strony w ZIP.');
          }
        }
        return;
      }
      if (!Number.isInteger(index)) return;
      const item = selections[index];
      if (!item) return;
      setActive(page);
      setSelection(item);
      setText(item.text ?? '');
      setExpanded(false);
      setPane('source');
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [preview, running, page, site]);

  function openFile(path: string) {
    if (archive.pages.includes(path) && path !== page) {
      setPage(path);
      setRunning(false);
      setPreview(undefined);
    }
    setSelection(undefined);
    setError('');
    setActive(path);
    setPane('source');
    setExpanded(false);
  }

  function update(path: string, value: SiteFile) {
    setError('');
    setSelection(undefined);
    if (running) setPreview(undefined);
    setRunning(false);
    setSite(current => ({ ...current, files: new Map(current.files).set(path, value) }));
  }

  function download(current = site) {
    try {
      const url = URL.createObjectURL(new Blob([packSite(current.files)], { type: 'application/zip' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = archive.name.replace(/\.zip$/i, '-edited.zip');
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setSaved(current);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Nie udało się utworzyć ZIP.');
    }
  }

  function editCanvas() {
    try {
      const document = createSitePage(site, page);
      setRunning(false);
      setPreview(undefined);
      openFile(page);
      onOpenCanvas({
        document,
        apply(next, save) {
          setSite(next);
          if (save) download(next);
        },
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Nie można otworzyć strony na płótnie.');
    }
  }

  if (canvasOpen) return null;

  function close() {
    if (!dirty || window.confirm('Zamknąć bez pobrania zmian w ZIP?')) onClose();
  }

  return (
    <dialog ref={dialog} className="code-workspace zip-workspace" aria-label="Edytor ZIP"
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
          <h2><FileArchive size={18} />{archive.name}</h2>
          <select aria-label="Strona HTML" value={page} onChange={event => openFile(event.target.value)}>
            {archive.pages.map(path => <option key={path}>{path}</option>)}
          </select>
          <div className="cw-actions">
            <button type="button" onClick={editCanvas} data-testid="zip-edit-canvas">
              <MousePointer2 />Edytuj na płótnie
            </button>
            <button type="button" aria-pressed={running} data-testid="zip-run" onClick={() => {
              setPreview(undefined);
              setSelection(undefined);
              setRunning(!running);
              setPane('preview');
            }}>{running ? <><Square />Zatrzymaj JS</> : <><Play />Uruchom JS</>}</button>
            <button type="button" className="cw-primary" data-testid="zip-download" onClick={() => download()}><Download />Pobierz ZIP</button>
            <button type="button" onClick={close} aria-label="Zamknij edytor ZIP"><X /></button>
          </div>
        </header>
        <nav className="cw-mobile-nav">
          <button aria-pressed={pane === 'library'} onClick={() => setPane('library')}>Pliki</button>
          <button aria-pressed={pane === 'source'} onClick={() => setPane('source')}>Kod</button>
          <button aria-pressed={pane === 'preview'} onClick={() => setPane('preview')}>Podgląd</button>
        </nav>
        <div className="cw-body" data-pane={pane} data-expanded={expanded}>
          <aside className="cw-library">
            <h3>Pliki ({files.length})</h3>
            {files.map(path => (
              <button key={path} type="button" title={path} aria-pressed={active === path}
                onClick={() => openFile(path)}>
                {path}{site.files.get(path) !== archive.files.get(path) && ' •'}
              </button>
            ))}
          </aside>
          <section className="cw-source">
            <div className="cw-name">
              <strong title={active}>{active}</strong>
              <button type="button" title="Przywróć oryginalny plik" aria-label="Przywróć oryginalny plik"
                disabled={content === archive.files.get(active)} onClick={() => {
                  if (window.confirm('Przywrócić oryginalną wersję tego pliku?')) update(active, archive.files.get(active)!);
                }}><RotateCcw /></button>
            </div>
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
            ) : !image && <p className="cw-empty">Ten plik zostanie zachowany w ZIP.</p>}
          </section>
          <section className="cw-preview">
            <div className="cw-preview-title">
              <h3>Podgląd</h3>
              <span>{running ? 'JS działa w izolacji' : 'Kliknij element, aby edytować HTML'}</span>
              <button type="button" aria-label="Powiększ podgląd" aria-pressed={expanded} onClick={() => setExpanded(!expanded)}>
                {expanded ? <Minimize2 /> : <Maximize2 />}
              </button>
            </div>
            {preview && <iframe key={preview.nonce} ref={frame} sandbox="allow-scripts" referrerPolicy="no-referrer"
              title="Podgląd ZIP" srcDoc={preview.html} />}
            {previewError && <p className="cw-empty" role="alert">{previewError}</p>}
            {preview && preview.warnings.length > 0 && <details className="cw-helpers">
              <summary>Brakujące lub zewnętrzne zasoby ({preview.warnings.length})</summary>
              {preview.warnings.map(item => <p key={item}>{item}</p>)}
            </details>}
          </section>
        </div>
        <footer className="cw-status" role="status">
          {error ? <strong role="alert">{error}</strong> : <>
            {dirty && <span>Zmiany do pobrania</span>}
            Podgląd offline. Uruchamiaj tylko zaufane skrypty. Pobierz ZIP, aby zachować zmiany.
          </>}
        </footer>
      </div>
    </dialog>
  );
}

import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Palette, Upload, X } from 'lucide-react';
import type { SiteWorkspaceModel } from '../hooks/useSiteWorkspace';
import { readSource } from '../utils/siteArchive';
import { prepareStyles, readStyleSource } from '../utils/styleImport';
import './styleImport.css';

interface Props {
  workspace: SiteWorkspaceModel;
  initial: string;
  onClose: () => void;
  onApplied: (page?: string) => void;
}

export default function StyleImportDialog({ workspace, initial, onClose, onApplied }: Props) {
  const { site, page, visible, onCanvas } = workspace;
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef(0);
  const [path, setPath] = useState(initial);
  const [name, setName] = useState('');
  const [css, setCss] = useState('');
  const [error, setError] = useState('');
  const [toPage, setToPage] = useState(Boolean(page && (visible || onCanvas || initial)));
  const sources = Array.from(site.files.keys()).filter(key => /\.(css|md)$/i.test(key));

  function read(name: string, value: string) {
    setName(name);
    try {
      setCss(readStyleSource(name, value));
      setError('');
    } catch (reason) {
      setCss('');
      setError(reason instanceof Error ? reason.message : 'Nie można odczytać stylów.');
    }
  }

  function choose(key: string) {
    request.current++;
    setPath(key);
    if (key) read(key, readSource(site.files.get(key)!));
    else { setName(''); setCss(''); setError(''); }
  }

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    if (initial) choose(initial);
    return () => element.close();
  }, [initial]);

  function apply() {
    try {
      const prepared = prepareStyles(css, site, path, toPage ? page : undefined);
      workspace.importStyles(prepared, toPage);
      onApplied(toPage ? page : undefined);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Sprawdź poprawność CSS.');
    }
  }

  return createPortal(
    <dialog ref={dialog} className="style-import" aria-labelledby="style-import-title"
      onCancel={event => { event.preventDefault(); onClose(); }} onKeyDown={event => event.stopPropagation()}>
      <header>
        <Palette size={19} />
        <h2 id="style-import-title">Importuj style</h2>
        <button type="button" aria-label="Zamknij import stylów" onClick={onClose}><X size={18} /></button>
      </header>
      <div className="si-body">
        <p>Wybierz CSS lub DESIGN.md z blokiem CSS, paletą HEX albo zmiennymi YAML.</p>
        <div className="si-sources">
          <label className="si-upload">
            <Upload size={15} /> Wybierz plik
            <input data-testid="style-file-input" type="file" accept=".css,.md,text/css,text/markdown"
              onChange={async event => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (!file) return;
                choose('');
                const id = request.current;
                if (file.size > 2 * 1024 * 1024) { setError('Maksymalny rozmiar stylów to 2 MB.'); return; }
                try {
                  const value = await file.text();
                  if (request.current === id) read(file.name, value);
                } catch { setError('Nie można odczytać pliku.'); }
              }} />
          </label>
          {sources.length > 0 && <select aria-label="Style z obszaru roboczego" value={path} onChange={e => choose(e.target.value)}>
            <option value="">Z obszaru roboczego…</option>
            {sources.map(key => <option key={key} value={key}>{key}</option>)}
          </select>}
        </div>
        <label className="si-field">Zastosuj do
          <select value={toPage ? 'page' : 'builder'} disabled={onCanvas}
            onChange={event => setToPage(event.target.value === 'page')}>
            {!onCanvas && <option value="builder">Płótno projektu</option>}
            {page && (onCanvas || visible || !workspace.generated) && <option value="page">Strona · {page}</option>}
          </select>
        </label>
        <label className="si-field">Podgląd CSS {name && `· ${name}`}
          <textarea data-testid="style-import-preview" value={css} spellCheck={false}
            onChange={event => { setCss(event.target.value); setError(''); }}
            placeholder="body { color: #172033; }" />
        </label>
        {error && <p role="alert">{error}</p>}
        <p>Reguły zostaną dodane po istniejących stylach. Usuń dyrektywy @import przed zastosowaniem.</p>
      </div>
      <footer>
        <button type="button" onClick={onClose}>Anuluj</button>
        <button type="button" disabled={!css.trim()} data-testid="style-import-apply" onClick={apply}>Zastosuj style</button>
      </footer>
    </dialog>, document.body);
}

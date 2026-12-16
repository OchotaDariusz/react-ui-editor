import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Check, ChevronDown, ChevronRight, Download, Ellipsis, File, FileCode2, FilePlus2,
  Folder, FolderOpen, FolderPlus, Image, Maximize2, Palette, Pencil, RotateCcw, Trash2, Upload, X,
} from 'lucide-react';
import type { SiteWorkspaceModel } from '../hooks/useSiteWorkspace';
import { indexSite, mediaType, sourceLanguage } from '../utils/siteArchive';
import { fileName, fileTree, parentPath, readLocalFiles, type FileAction } from '../utils/siteFiles';
import './workspaceExplorer.css';

const StyleImportDialog = lazy(() => import('./StyleImportDialog'));

interface Props {
  workspace: SiteWorkspaceModel;
  sidebar?: boolean;
  onOpen?: (path: string) => void;
  onChanged?: (focus?: string) => void;
}

type Edit = { kind: 'file' | 'folder' | 'move'; path: string };

export function WorkspaceExplorer({ workspace, sidebar, onOpen = workspace.openFile, onChanged }: Props) {
  const { site, original, active } = workspace;
  const tree = useMemo(() => fileTree(site.files), [site.files]);
  const [closed, setClosed] = useState<Set<string>>(() => site.files.size > 80
    ? new Set(Array.from(tree.keys()).filter(path => path && !active.startsWith(path))) : new Set());
  const [collapsed, setCollapsed] = useState(false);
  const [styleFile, setStyleFile] = useState<string>();
  const [menu, setMenu] = useState('');
  const [folder, setFolder] = useState<string>();
  const [edit, setEdit] = useState<Edit>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const upload = useRef<HTMLInputElement>(null);
  const directory = useRef<HTMLInputElement>(null);
  const reading = useRef(false);
  useEffect(() => () => { reading.current = false; }, []);
  const current = useRef(workspace);
  current.current = workspace;
  const target = folder !== undefined && tree.has(folder) ? folder : parentPath(active);
  const selected = folder !== undefined && tree.has(folder) ? folder : active;

  function reset() {
    if (workspace.error) workspace.setError('');
    setMenu('');
    setEdit(undefined);
    setError('');
  }

  function run(action: FileAction, focus?: string) {
    current.current.change(action, focus);
    reset();
    onChanged?.(focus);
  }

  function reveal(path: string) {
    setFolder(path.endsWith('/') || !path ? path : undefined);
    setClosed(previous => new Set(Array.from(previous).filter(key => !path.startsWith(key))));
    setCollapsed(false);
  }

  function start(kind: Edit['kind'], path = target) {
    reset();
    reveal(path);
    setEdit({ kind, path });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!edit) return;
    const value = String(new FormData(event.currentTarget).get('name')).trim();
    const isFolder = edit.kind === 'folder' || (edit.kind === 'move' && edit.path.endsWith('/'));
    try {
      if (!value || value.endsWith('/')) throw new Error('Wpisz nazwę bez końcowego ukośnika.');
      const path = (edit.kind === 'move' ? '' : edit.path) + value + (isFolder ? '/' : '');
      if (edit.kind === 'move') {
        if (path === edit.path) { reset(); return; }
        run({ kind: 'move', path: edit.path, to: path });
      } else {
        const content = /\.html?$/i.test(path) ? '<!doctype html>\n<html>\n<head><meta charset="utf-8"></head>\n<body>\n  <h1>Nowa strona</h1>\n</body>\n</html>\n' : '';
        run({ kind: 'add', entries: new Map([[path, content]]) }, isFolder ? undefined : path);
      }
      reveal(path);
    } catch (reason) { report(reason); }
  }

  function report(reason: unknown) {
    setError(reason instanceof Error ? reason.message : 'Nie udało się zmienić plików.');
  }

  function remove(path: string) {
    reset();
    const count = Array.from(site.files.keys()).filter(key => key.startsWith(path) && !key.endsWith('/')).length;
    const label = path.endsWith('/') ? `folder „${path}” wraz z zawartością (pliki: ${count})` : `plik „${path}”`;
    if (!window.confirm(`Usunąć ${label} z obszaru roboczego?`)) return;
    try {
      run({ kind: 'remove', path });
      reveal(parentPath(path));
    } catch (reason) { report(reason); }
  }

  async function importFiles(event: ChangeEvent<HTMLInputElement>, openFolder: boolean) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!files.length) return;
    reset();
    setLoading(true);
    reading.current = true;
    try {
      const entries = await readLocalFiles(files, openFolder ? '' : target, openFolder);
      if (!reading.current) return;
      if (!entries.size) throw new Error('Brak plików do otwarcia.');
      // An uploaded index can take the place of the generated snapshot.
      // Actual workspace files are never overwritten by a batch upload.
      if (openFolder || (current.current.generated && entries.has('index.html'))) {
        const name = openFolder ? files[0].webkitRelativePath.split('/')[0] : 'workspace';
        if (current.current.replace(indexSite(name, entries))) {
          setClosed(new Set());
          setFolder(undefined);
          setCollapsed(false);
        }
      } else {
        run({ kind: 'add', entries });
        reveal(target);
      }
    } catch (reason) { report(reason); }
    finally { reading.current = false; setLoading(false); }
  }

  function row(path: string, depth: number) {
    const folder = path.endsWith('/');
    const expanded = folder && !closed.has(path);
    const Icon = folder ? (expanded ? FolderOpen : Folder) :
      mediaType(path).startsWith('image/') ? Image : sourceLanguage(path) ? FileCode2 : File;
    const changed = !folder && site.files.get(path) !== original.files.get(path);
    return (
      <li key={path}>
        <div className="we-row" data-current={selected === path} data-menu={menu === path}
          onContextMenu={event => { event.preventDefault(); reset(); setMenu(path); }}>
          <button type="button" className="we-entry" style={{ paddingLeft: 4 + Math.min(depth, 7) * 13 }}
            title={path} aria-expanded={folder ? expanded : undefined}
            aria-current={active === path ? 'page' : undefined}
            onKeyDown={event => {
              if (event.key === 'F2') { event.preventDefault(); start('move', path); }
              if (event.key === 'Delete') { event.preventDefault(); remove(path); }
            }}
            onClick={() => {
              reset();
              if (!folder) { setFolder(undefined); onOpen(path); return; }
              setFolder(path);
              const next = new Set(closed);
              if (expanded) next.add(path); else next.delete(path);
              setClosed(next);
            }}>
            {folder ? (expanded ? <ChevronDown /> : <ChevronRight />) : <i />}
            <Icon className={folder ? 'we-folder' : 'we-file'} />
            <span>{fileName(path)}</span>
            {changed && <b aria-label="Zmieniono">•</b>}
          </button>
          <button type="button" className="we-more" aria-label={`Opcje: ${path}`} aria-expanded={menu === path}
            onClick={() => { reset(); if (menu !== path) setMenu(path); }}><Ellipsis /></button>
        </div>
        {menu === path && <div className="we-menu">
          {folder && <>
            <button type="button" onClick={() => start('file', path)}><FilePlus2 />Nowy plik</button>
            <button type="button" onClick={() => start('folder', path)}><FolderPlus />Nowy folder</button>
          </>}
          {/\.(css|md)$/i.test(path) && <button type="button" onClick={() => { reset(); setStyleFile(path); }}>
            <Palette />Importuj style
          </button>}
          <button type="button" onClick={() => start('move', path)}><Pencil />Zmień nazwę lub przenieś</button>
          {!folder && <button type="button" onClick={() => { workspace.downloadFile(path); reset(); }}><Download />Pobierz plik</button>}
          <button type="button" className="we-delete" onClick={() => remove(path)}><Trash2 />Usuń</button>
        </div>}
        {expanded && <ul>{tree.get(path)?.map(child => row(child, depth + 1))}</ul>}
      </li>
    );
  }

  const caption = edit?.kind === 'move' ? 'Zmień nazwę lub przenieś' : edit?.kind === 'folder' ? 'Nowy folder' : 'Nowy plik';
  return (
    <section className="workspace-explorer" data-testid="workspace-explorer" aria-label="Eksplorator plików"
      onKeyDown={event => {
        if (event.key === 'Escape' && (edit || menu)) { event.preventDefault(); reset(); }
        if (!event.ctrlKey && !event.metaKey) event.stopPropagation();
      }}>
      {styleFile !== undefined && <Suspense fallback={<div role="status">Otwieranie importu…</div>}>
        <StyleImportDialog initial={styleFile} workspace={workspace} onClose={() => setStyleFile(undefined)}
          onApplied={page => {
            setStyleFile(undefined);
            if (page) onChanged?.(page);
            else workspace.close();
          }} />
      </Suspense>}
      <div className="we-bar">
        <button type="button" className="we-label" aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? <ChevronRight /> : <ChevronDown />}Eksplorator
        </button>
        <button type="button" title="Nowy plik" onClick={() => start('file')}><FilePlus2 /></button>
        <button type="button" title="Nowy folder" onClick={() => start('folder')}><FolderPlus /></button>
        {(!sidebar || !workspace.generated || collapsed) && <button type="button" title="Dodaj pliki" disabled={loading} onClick={() => upload.current?.click()}><Upload /></button>}
        {sidebar && (!workspace.generated || collapsed) && <button type="button" title="Otwórz folder" disabled={loading} onClick={() => directory.current?.click()}><FolderOpen /></button>}
        {sidebar && <button type="button" title="Otwórz edytor plików" onClick={() => onOpen(active)}><Maximize2 /></button>}
      </div>
      <input hidden ref={upload} type="file" multiple data-testid="workspace-add-files" onChange={event => importFiles(event, false)} />
      {sidebar && <input hidden type="file" multiple data-testid="workspace-open-folder" ref={directory}
        {...{ webkitdirectory: '' }} onChange={event => importFiles(event, true)} />}
      {!collapsed && <>
        {sidebar && workspace.generated && <div className="we-quick">
          <button type="button" title="Otwórz folder" disabled={loading} onClick={() => directory.current?.click()}><FolderOpen />Otwórz folder</button>
          <button type="button" title="Dodaj pliki" disabled={loading} onClick={() => upload.current?.click()}><Upload />Dodaj pliki</button>
        </div>}
        <div className="we-root">
          <button type="button" title="Wybierz folder główny" aria-pressed={folder === ''} onClick={() => { reset(); reveal(''); }}>
            <FolderOpen /><span>{site.name.replace(/\.zip$/i, '')}{workspace.dirty && ' •'}</span>
          </button>
          <button type="button" data-testid="import-styles-btn" title="Importuj style z CSS lub DESIGN.md"
            onClick={() => { reset(); setStyleFile(''); }}><Palette />Importuj style</button>
          {sidebar && !workspace.onCanvas && !workspace.generated && <button type="button" title="Pobierz obszar roboczy jako ZIP" onClick={() => workspace.download()}><Download /></button>}
          {sidebar && !workspace.generated &&
            <button type="button" title="Wróć do plików bieżącego projektu" onClick={() => workspace.replace()}><RotateCcw /></button>}
        </div>
        {edit && <form className="we-form" onSubmit={submit}>
          <label htmlFor="we-name">{caption}{edit.kind !== 'move' && ` · /${edit.path}`}</label>
          <div>
            <input id="we-name" name="name" autoFocus autoComplete="off" required key={edit.kind + edit.path}
              defaultValue={edit.kind === 'move' ? edit.path.replace(/\/$/, '') : ''}
              onFocus={event => {
                if (edit.kind === 'move') event.target.setSelectionRange(parentPath(edit.path).length, event.target.value.length);
              }}
              placeholder={edit.kind === 'folder' ? 'assets' : 'css/style.css'} />
            <button type="submit" title="Zatwierdź"><Check /></button>
            <button type="button" title="Anuluj zmianę" onClick={reset}><X /></button>
          </div>
          {edit.kind === 'move' && <small>Podaj ścieżkę od folderu głównego.</small>}
        </form>}
        {loading && <div role="status">Otwieranie plików…</div>}
        {(error || workspace.error) && <div role="alert">{error || workspace.error}</div>}
        <ul className="we-tree">{tree.get('')?.map(path => row(path, 0))}</ul>
        {!site.files.size && <small>Dodaj pliki lub utwórz nowy plik.</small>}
      </>}
    </section>
  );
}

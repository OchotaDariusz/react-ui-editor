import { embedWorkspacePage } from '../utils/sitePreview';
import { standaloneFiles, standaloneHtml } from '../utils/standalone';
import { useEffect, useMemo, useState } from 'react';
import { type SiteArchive, type SiteFile, packSite, readSource } from '../utils/siteArchive';
import { changeFiles, type FileAction } from '../utils/siteFiles';
import { appendPageStyles, createSitePage } from '../utils/siteCanvas';
import type { useSiteCanvas } from './useSiteCanvas';

function start(site: SiteArchive) {
  const page = site.pages[0] ?? '';
  const active = page || Array.from(site.files.keys()).find(key => !key.endsWith('/')) || '';
  return { site, saved: site, original: site, active, page };
}

function saveBlob(data: Blob, name: string) {
  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// One workspace backs the sidebar, source editor and visual canvas. The
// generated page follows the builder until the user starts a separate draft.
export function useSiteWorkspace(html: string, canvas: ReturnType<typeof useSiteCanvas>, applyBuilderStyles: (css: string) => void) {
  const generated = useMemo(() => start({
    name: 'workspace', files: new Map([['index.html', html]]), pages: ['index.html'], root: '',
  }), [html]);
  const [draft, setDraft] = useState<ReturnType<typeof start>>();
  const state = draft ?? generated;
  const { site, active, page, saved } = state;
  const [styleUndo, setStyleUndo] = useState<{ before: SiteArchive; after: SiteArchive; path: string }>();
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const dirty = saved !== site;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function replace(next?: SiteArchive, show = false) {
    if ((dirty || canvas.active?.dirty) && !window.confirm('Zastąpić obszar roboczy i odrzucić niepobrane zmiany?')) return false;
    canvas.active?.finish('apply');
    setStyleUndo(undefined);
    setDraft(next ? start(next) : undefined);
    setVisible(show);
    setError('');
    return true;
  }

  async function download(current = site) {
    try {
      const file = new Blob([packSite(await standaloneFiles(current))], { type: 'application/zip' });
      saveBlob(file, current.name.replace(/\.zip$/i, '') + '-edited.zip');
      setDraft(prev => prev?.site === current ? { ...prev, saved: current } : prev);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Nie udało się utworzyć ZIP.');
    }
  }

  function begin(current = state) {
    const document = createSitePage(current.site, current.page);
    const opened = { ...current, active: current.page };
    setDraft(opened);
    setVisible(true);
    setError('');
    canvas.open({
      document,
      apply(next, save) {
        setDraft({ ...opened, site: next });
        if (save) download(next);
      },
    });
  }

  function openFile(path: string) {
    canvas.active?.finish('apply');
    setDraft(prev => {
      const current = prev ?? state;
      return { ...current, active: path, page: current.site.pages.includes(path) ? path : current.page };
    });
    setError('');
    setVisible(true);
  }

  function update(path: string, value: SiteFile) {
    setError('');
    setDraft(prev => {
      const current = prev ?? state;
      if (!current.site.files.has(path)) return current;
      return { ...current, site: { ...current.site, files: new Map(current.site.files).set(path, value) } };
    });
  }

  function change(action: FileAction, focus?: string) {
    const editing = canvas.active;
    const source = editing ? editing.document.archive(editing.nodes) : site;
    const { next, relocate } = changeFiles(source, action);
    const activePage = next.pages.includes(relocate(page)) ? relocate(page) : next.pages[0] ?? '';
    const selected = focus ?? relocate(active);
    const current = {
      ...state, site: next,
      page: next.pages.includes(selected) ? selected : activePage,
      active: next.files.has(selected) ? selected : activePage || start(next).active,
    };
    setError('');
    // Reparse after a path change so selection offsets, assets and undo
    // history never refer to files that have been moved or removed.
    if (editing && current.page && (!focus || next.pages.includes(focus))) {
      begin(current);
    } else {
      editing?.finish('apply');
      setDraft(current);
      if (focus) setVisible(true);
    }
  }

  return {
    ...state, error, setError, generated: !draft,
    dirty: dirty || Boolean(canvas.active?.dirty),
    onCanvas: Boolean(canvas.active), visible: visible && !canvas.active,
    replace, openFile, update, change, begin, download,
    canUndoStyle: styleUndo?.after === site && styleUndo.path === page,
    undoStyle() {
      if (styleUndo?.after === site) setDraft({ ...state, site: styleUndo.before });
      setStyleUndo(undefined);
    },
    importStyles(css: string, toPage: boolean) {
      if (canvas.active) canvas.active.importStyles(css);
      else if (toPage && page) {
        const source = readSource(site.files.get(page)!);
        const result = appendPageStyles(source, css);
        if (result === source) throw new Error('Te style już są na stronie.');
        const after = { ...site, files: new Map(site.files).set(page, result) };
        setStyleUndo({ before: site, after, path: page });
        setDraft({ ...state, active: page, site: after });
        setVisible(true);
      } else applyBuilderStyles(css);
    },
    close() {
      if (state.original === generated.original && site === state.original) setDraft(undefined);
      setVisible(false);
      setError('');
    },
    async downloadFile(path: string) {
      const current = canvas.active ? canvas.active.document.archive(canvas.active.nodes) : site;
      const file = current.files.get(path);
      if (file !== undefined && current.pages.includes(path)) {
        try {
          const html = await standaloneHtml(embedWorkspacePage(current, path));
          saveBlob(new Blob([html], { type: 'text/html' }), path.split('/').pop()!);
        } catch {
          setError('Nie udało się dołączyć zasobów strony.');
        }
      } else if (file !== undefined) saveBlob(new Blob([typeof file === 'string' ? file : new Uint8Array(file)]), path.split('/').pop()!);
    },
  };
}

export type SiteWorkspaceModel = ReturnType<typeof useSiteWorkspace>;

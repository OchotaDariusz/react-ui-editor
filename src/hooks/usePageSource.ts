import { useCallback, useEffect, useMemo, useState } from 'react';
import type { NodesMap } from '../types/editor';
import type { NodesUpdater } from '../utils/editorHistory';
import { isNodeLockedInTree } from '../utils/alignAndLock';
import { reconcilePage, serializePage, sourceNodeAt, type PageSource } from '../utils/pageSource';
import { SourceError, validatePageCss } from '../utils/pageSyntax';
import { bindSourceNodes } from '../utils/projectStyle';

type Language = 'html' | 'css';
interface Draft {
  base: string;
  value: string;
  error?: { message: string; offset: number };
}

interface PageEditorState {
  html?: Draft;
  css?: Draft;
  synced?: PageSource & { canonical: string };
}

export function usePageSource(
  nodes: NodesMap,
  commit: (updater: NodesUpdater) => void,
  selectedId: string,
  onSelect: (ids: string[]) => void,
) {
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState<Language>('html');
  const [state, setState] = useState<PageEditorState>({});
  const canonical = useMemo(() => open ? serializePage(nodes) : undefined, [nodes, open]);
  const markup = state.synced?.canonical === canonical?.html ? state.synced : canonical;
  const canvasValue = language === 'html' ? canonical?.html ?? '' : nodes.root.props.pageCss ?? '';
  const draft = state[language];
  const conflict = Boolean(draft && draft.base !== canvasValue);
  const status = !draft ? 'synced' : conflict ? 'conflict' : draft.error ? 'invalid' : 'pending';
  const value = draft?.value ?? (language === 'html' ? markup?.html ?? '' : canvasValue);

  const sync = useCallback(() => {
    if (!draft || !open) return;
    try {
      let next = nodes;
      let synced = state.synced;
      if (language === 'html') {
        const result = reconcilePage(nodes, draft.value);
        next = bindSourceNodes(nodes, result.nodes);
        synced = { html: draft.value, ranges: result.ranges, canonical: serializePage(next).html };
      } else {
        validatePageCss(draft.value);
        if (draft.value !== canvasValue) {
          const props = { ...nodes.root.props };
          if (draft.value) props.pageCss = draft.value;
          else delete props.pageCss;
          next = { ...nodes, root: { ...nodes.root, props } };
        }
      }
      if (next !== nodes) commit(current => current === nodes ? next : current);
      setState(current => ({ ...current, synced, [language]: undefined }));
    } catch (reason) {
      const error = reason instanceof SourceError
        ? { message: reason.message, offset: reason.offset }
        : { message: 'Could not read the page. Check its structure.', offset: 0 };
      setState(current => ({ ...current, [language]: { ...draft, base: canvasValue, error } }));
    }
  }, [draft, open, nodes, state.synced, language, canvasValue, commit]);

  useEffect(() => {
    if (!open || status !== 'pending') return;
    const timer = window.setTimeout(sync, 380);
    return () => window.clearTimeout(timer);
  }, [open, status, sync]);

  const reveal = useMemo(() => {
    if (language !== 'html' || draft || selectedId === 'root') return;
    const range = markup?.ranges.find(item => item.id === selectedId);
    if (range) return { from: range.from, to: range.openEnd };
  }, [language, draft, markup, selectedId]);

  function flush() {
    if (status === 'pending') sync();
  }

  return {
    open,
    setOpen,
    hasDraft: Boolean(state.html || state.css),
    flush,
    resetPage: useCallback(() => {
      setState({});
      setLanguage('html');
    }, []),
    panel: {
      language,
      value,
      status: status as 'synced' | 'conflict' | 'invalid' | 'pending',
      error: conflict ? {
        message: 'The canvas changed while you were editing. Use source to replace those edits, or revert to keep the canvas.',
        offset: 0,
      } : draft?.error,
      reveal,
      onLanguageChange: (next: Language) => {
        flush();
        setLanguage(next);
      },
      onChange: (source: string) => {
        setState(current => ({
          ...current,
          [language]: { value: source, base: current[language]?.base ?? canvasValue },
        }));
      },
      onCursor: (offset: number) => {
        if (language !== 'html' || !markup || draft) return;
        const id = sourceNodeAt(markup.ranges, offset);
        if (id && id !== selectedId && nodes[id] && !isNodeLockedInTree(nodes, id)) onSelect([id]);
      },
      onReset: () => setState(current => ({
        ...current,
        [language]: undefined,
        synced: language === 'html' ? undefined : current.synced,
      })),
      onSync: sync,
      onClose: () => {
        flush();
        setOpen(false);
      },
    },
  };
}

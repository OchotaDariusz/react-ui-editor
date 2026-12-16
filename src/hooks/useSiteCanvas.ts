import { useEffect, useState } from 'react';
import { useEditorHistory } from './useEditorHistory';
import type { SitePage } from '../utils/siteCanvas';
import type { SiteArchive } from '../utils/siteArchive';
import type { NodeType } from '../types/editor';
import { canPlaceLayer } from '../utils/canvasDrop';
import { isNodeLockedInTree, toggleNodeLockInTree } from '../utils/alignAndLock';
import { siblingMove } from '../utils/layerMoves';
import { setNodeHtmlAttrInTree, removeNodeHtmlAttrInTree } from '../utils/elementMetadata';
import {
  deleteNodeFromTree, duplicateNodeInTree, insertNewNodeAtTarget,
  moveNodeRelativeToTarget, toggleNodeVisibilityInTree, updateNodeInTree, type DropPosition,
} from '../utils/editorLogic';

interface Session {
  document: SitePage;
  apply: (site: SiteArchive, download: boolean) => void;
}

const emptyHistory = () => ({ past: [], present: {}, future: [] });

// Keep the archive and temporary nodes out of the builder project's autosave.
export function useSiteCanvas() {
  const [session, setSession] = useState<Session>();
  const { history, setHistory, commitNodes, undo, redo } = useEditorHistory(emptyHistory);
  const [selection, select] = useState('root');
  const nodes = history.present;
  const id = nodes[selection] ? selection : 'root';
  const dirty = session && nodes !== session.document.initial;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function open(next: Session) {
    setHistory({ ...emptyHistory(), present: next.document.initial });
    select('root');
    setSession(next);
  }

  if (!session) return { open };
  const { document, apply } = session;
  const selected = nodes[id];
  const locked = isNodeLockedInTree(nodes, id);

  function finish(mode: 'apply' | 'download' | 'cancel') {
    if (mode === 'cancel') {
      if (dirty && !window.confirm('Odrzucić zmiany wprowadzone na płótnie?')) return;
    } else {
      apply(document.archive(nodes), mode === 'download');
    }
    setSession(undefined);
    setHistory(emptyHistory());
  }

  function move(source: string, target: string, position: DropPosition) {
    if (!canPlaceLayer(nodes, source, target, position)) return;
    commitNodes(moveNodeRelativeToTarget(nodes, source, target, position));
    select(source);
  }

  function add(type: NodeType, target = id, position: DropPosition = selected.type === 'Container' ? 'inside' : 'after') {
    if (!canPlaceLayer(nodes, undefined, target, position)) return;
    const result = insertNewNodeAtTarget(nodes, type, target, position);
    if (!result.createdId) return;
    const node = result.nodes[result.createdId];
    // New tags inherit the site's CSS, without the builder's default utilities.
    node.props = { placeholder: node.props.placeholder };
    if (type === 'Image') node.props.src = document.images[0]?.src ?? '';
    commitNodes(result.nodes);
    select(node.id);
  }

  function remove() {
    if (locked || id === 'root') return;
    commitNodes(deleteNodeFromTree(nodes, id).nodes);
    select(selected.parentId ?? 'root');
  }

  function duplicate() {
    if (locked) return;
    const result = duplicateNodeInTree(nodes, id);
    if (!result.createdId) return;
    commitNodes(result.nodes);
    select(result.createdId);
  }

  function keydown(event: KeyboardEvent) {
    const key = event.key.toLowerCase();
    const mod = event.ctrlKey || event.metaKey;
    if (mod && key === 's') finish('download');
    else if ((event.target as HTMLElement)?.closest?.('input,textarea,select,[contenteditable]')) return;
    else if (mod && key === 'z') event.shiftKey ? redo() : undo();
    else if (mod && key === 'y') redo();
    else if (key === 'delete' || key === 'backspace') remove();
    else if (event.altKey && (key === 'arrowup' || key === 'arrowdown')) {
      const next = siblingMove(nodes, id, key === 'arrowup' ? -1 : 1);
      if (next) move(id, next.targetId, next.position);
    } else return;
    event.preventDefault();
  }

  return { open, active: {
    document, nodes, history, undo, redo, finish, keydown, id, selected, locked, dirty,
    select, add, move, remove, duplicate,
    importStyles(css: string) {
      commitNodes(prev => updateNodeInTree(prev, 'root', 'pageCss',
        [prev.root.props.pageCss, css].filter(Boolean).join('\n\n'), true));
    },
    update(key: string, value: string, prop = false) {
      if (locked) return;
      commitNodes(prev => {
        const next = updateNodeInTree(prev, id, key, value, prop);
        if (key !== 'content' || !selected.props.zipOrigin || selected.htmlAttrs?.id) return next;
        const name = value.trim().slice(0, 60) || selected.props.htmlTag || selected.type;
        return updateNodeInTree(next, id, 'name', name);
      });
    },
    attribute(key: string, value: string) {
      if (!locked) commitNodes(prev => value
        ? setNodeHtmlAttrInTree(prev, id, key, value)
        : removeNodeHtmlAttrInTree(prev, id, key));
    },
    visibility: (layer: string) => commitNodes(prev => toggleNodeVisibilityInTree(prev, layer)),
    lock: (layer: string) => commitNodes(prev => toggleNodeLockInTree(prev, layer)),
  } };
}

export type SiteCanvas = NonNullable<ReturnType<typeof useSiteCanvas>['active']>;

import { useCallback, useState } from 'react';
import type { HistoryState } from '../types/editor';
import { commitHistory, redoHistory, undoHistory, type NodesUpdater } from '../utils/editorHistory';

export function useEditorHistory(initialize: () => HistoryState) {
  const [history, setHistory] = useState(initialize);
  const commitNodes = useCallback((updater: NodesUpdater) => {
    setHistory((current) => commitHistory(current, updater));
  }, []);
  const undo = useCallback(() => setHistory(undoHistory), []);
  const redo = useCallback(() => setHistory(redoHistory), []);
  return { history, setHistory, commitNodes, undo, redo };
}

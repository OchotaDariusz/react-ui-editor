import type { HistoryState, NodesMap } from '../types/editor';

export const EDITOR_HISTORY_LIMIT = 100;
export type NodesUpdater = NodesMap | ((nodes: NodesMap) => NodesMap);

export function commitHistory(state: HistoryState, updater: NodesUpdater, baseline = state.present): HistoryState {
  const present = typeof updater === 'function' ? updater(state.present) : updater;
  if (present === baseline) return present === state.present ? state : { ...state, present };
  return { past: [...state.past, baseline].slice(-EDITOR_HISTORY_LIMIT), present, future: [] };
}

export function undoHistory(state: HistoryState): HistoryState {
  if (!state.past.length) return state;
  return {
    past: state.past.slice(0, -1),
    present: state.past[state.past.length - 1],
    future: [state.present, ...state.future],
  };
}

export function redoHistory(state: HistoryState): HistoryState {
  if (!state.future.length) return state;
  return {
    past: [...state.past, state.present].slice(-EDITOR_HISTORY_LIMIT),
    present: state.future[0],
    future: state.future.slice(1),
  };
}

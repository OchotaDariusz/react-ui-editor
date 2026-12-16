import type { NodesMap } from '../types/editor';

export const AUTO_SAVE_INTERVAL_MS = 5000;
export const AUTO_SAVE_TOAST_DURATION_MS = 2800;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface AutoSaveSavedMeta {
  changed: boolean;
  savedAt: number;
}

export interface AutoSaveControllerOptions {
  getNodes: () => NodesMap;
  storage: StorageLike | null | undefined;
  storageKey: string;
  intervalMs?: number;
  initialSerialized?: string | null;
  onSaved?: (serialized: string, meta: AutoSaveSavedMeta) => void;
  setIntervalFn?: (fn: () => void, ms: number) => number;
  clearIntervalFn?: (id: number) => void;
  nowFn?: () => number;
}

export interface AutoSaveController {
  start: () => void;
  stop: () => void;
  flush: (openedProject?: NodesMap) => boolean;
}

export function shouldNotifyAutoSave(
  nextSerialized: string,
  prevSerialized: string | null
): boolean {
  return nextSerialized !== prevSerialized;
}

export function formatAutoSaveTime(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
    date.getSeconds()
  )}`;
}

export function persistTreeState(
  storage: StorageLike | null | undefined,
  storageKey: string,
  nodes: NodesMap,
  previousSerialized: string | null = null
): string | null {
  if (!storage) return null;
  try {
    const serialized = JSON.stringify(nodes);
    // An idle tab must not replace a newer snapshot when its timer fires or it closes.
    if (serialized === previousSerialized) {
      const current = storage.getItem(storageKey);
      if (current !== null) return current === serialized ? serialized : null;
    }
    storage.setItem(storageKey, serialized);
    return serialized;
  } catch {
    return null;
  }
}

export function createAutoSaveController({
  getNodes,
  storage,
  storageKey,
  intervalMs = AUTO_SAVE_INTERVAL_MS,
  initialSerialized = null,
  onSaved,
  setIntervalFn = (fn, ms) => window.setInterval(fn, ms),
  clearIntervalFn = (id) => window.clearInterval(id),
  nowFn = () => Date.now(),
}: AutoSaveControllerOptions): AutoSaveController {
  let timerId: number | null = null;
  let lastSerialized: string | null = initialSerialized;

  const flush = (openedProject?: NodesMap): boolean => {
    // An explicit switch must replace the snapshot even if this tab last
    // saved an identical tree. Timer and unload writes still protect idle tabs.
    const serialized = persistTreeState(
      storage, storageKey, openedProject ?? getNodes(), openedProject ? null : lastSerialized
    );
    if (serialized !== null) {
      const changed = shouldNotifyAutoSave(serialized, lastSerialized);
      lastSerialized = serialized;
      onSaved?.(serialized, { changed, savedAt: nowFn() });
      return true;
    }
    return false;
  };

  const start = () => {
    if (timerId !== null) return;
    timerId = setIntervalFn(() => {
      flush();
    }, intervalMs);
  };

  const stop = () => {
    if (timerId === null) return;
    clearIntervalFn(timerId);
    timerId = null;
  };

  return {
    start,
    stop,
    flush,
  };
}

import { useCallback, useEffect, useRef, useState, type SetStateAction } from 'react';
import { LEFT_SIDEBAR_COLLAPSED_STORAGE_KEY, RIGHT_SIDEBAR_COLLAPSED_STORAGE_KEY } from '../constants/editorDefaults';
import { readStoredBoolean, writeStoredString } from '../utils/storage';

/** Small screens use one temporary drawer; desktop preferences stay intact. */
export function useWorkspacePanels() {
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 1100px)').matches);
  const compactRef = useRef(compact);
  compactRef.current = compact;
  const [drawer, setDrawer] = useState<'left' | 'right' | null>(null);
  const [desktopLeft, setDesktopLeft] = useState(() => readStoredBoolean(LEFT_SIDEBAR_COLLAPSED_STORAGE_KEY, false));
  const [desktopRight, setDesktopRight] = useState(() => readStoredBoolean(RIGHT_SIDEBAR_COLLAPSED_STORAGE_KEY, false));
  useEffect(() => {
    const query = window.matchMedia('(max-width: 1100px)');
    const update = () => { setCompact(query.matches); setDrawer(null); };
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  useEffect(() => { writeStoredString(LEFT_SIDEBAR_COLLAPSED_STORAGE_KEY, String(desktopLeft)); }, [desktopLeft]);
  useEffect(() => { writeStoredString(RIGHT_SIDEBAR_COLLAPSED_STORAGE_KEY, String(desktopRight)); }, [desktopRight]);
  useEffect(() => {
    if (!compact || !drawer) return;
    const dismiss = (event: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      if (event.key === 'Escape' && !(event.target as HTMLElement)?.closest('input, textarea, select')) {
        event.preventDefault();
        setDrawer(null);
      }
    };
    window.addEventListener('keydown', dismiss);
    return () => window.removeEventListener('keydown', dismiss);
  }, [compact, drawer]);

  const setLeftSidebarCollapsed = useCallback((update: SetStateAction<boolean>) => {
    if (!compactRef.current) { setDesktopLeft(update); return; }
    setDrawer((current) => {
      const collapsed = typeof update === 'function' ? update(current !== 'left') : update;
      return collapsed ? current === 'left' ? null : current : 'left';
    });
  }, []);
  const setRightSidebarCollapsed = useCallback((update: SetStateAction<boolean>) => {
    if (!compactRef.current) { setDesktopRight(update); return; }
    setDrawer((current) => {
      const collapsed = typeof update === 'function' ? update(current !== 'right') : update;
      return collapsed ? current === 'right' ? null : current : 'right';
    });
  }, []);

  const dismissDrawer = useCallback(() => setDrawer(null), []);

  return {
    compact,
    leftSidebarCollapsed: compact ? drawer !== 'left' : desktopLeft,
    rightSidebarCollapsed: compact ? drawer !== 'right' : desktopRight,
    setLeftSidebarCollapsed,
    setRightSidebarCollapsed,
    dismissDrawer,
  };
}

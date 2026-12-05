import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Manages a temporary boolean flag that resets automatically after `durationMs`
 * and cleans up pending timers safely on re-trigger or component unmount.
 */
export function useTemporaryFlag(durationMs = 1800) {
  const [active, setActive] = useState(false);
  const timerRef = useRef<number | null>(null);

  const clear = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setActive(false);
  }, []);

  const trigger = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    setActive(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setActive(false);
    }, durationMs);
  }, [durationMs]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  return [active, trigger, clear] as const;
}

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

export interface UseLongPressOptions {
  /** Hold duration required to trigger action (ms) */
  durationMs?: number;
  /** Delay before progress indicator becomes visible (ms) */
  revealDelayMs?: number;
  onTrigger: () => void;
}

export function useLongPressAction({
  durationMs = 4000,
  revealDelayMs = 450,
  onTrigger,
}: UseLongPressOptions) {
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const triggeredRef = useRef(false);
  const onTriggerRef = useRef(onTrigger);
  const [holdProgress, setHoldProgress] = useState(0);

  onTriggerRef.current = onTrigger;

  const cancel = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    startTimeRef.current = null;
    setHoldProgress(0);
  }, []);

  useEffect(() => cancel, [cancel]);

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      // Only react to primary mouse button or touch/pen
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      cancel();
      triggeredRef.current = false;
      const start = performance.now();
      startTimeRef.current = start;

      const tick = () => {
        if (startTimeRef.current === null) return;
        const elapsed = performance.now() - startTimeRef.current;
        if (elapsed >= revealDelayMs) {
          const p = Math.min(1, (elapsed - revealDelayMs) / Math.max(1, durationMs - revealDelayMs));
          setHoldProgress(p);
        }
        if (elapsed < durationMs) {
          rafRef.current = window.requestAnimationFrame(tick);
        }
      };

      rafRef.current = window.requestAnimationFrame(tick);
      timerRef.current = window.setTimeout(() => {
        cancel();
        triggeredRef.current = true;
        try {
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate(40);
          }
        } catch {
          // ignore
        }
        onTriggerRef.current();
      }, durationMs);
    },
    [cancel, durationMs, revealDelayMs]
  );

  const shouldSuppressClick = useCallback(() => {
    if (triggeredRef.current) {
      triggeredRef.current = false;
      return true;
    }
    return false;
  }, []);

  return {
    holdProgress,
    handlers: {
      onPointerDown,
      onPointerUp: cancel,
      onPointerLeave: cancel,
      onPointerCancel: cancel,
      onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    },
    shouldSuppressClick,
  };
}

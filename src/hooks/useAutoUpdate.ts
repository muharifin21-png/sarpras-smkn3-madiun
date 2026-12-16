import { useEffect, useRef } from 'react';

interface UseAutoUpdateOptions {
  flushWrites: () => Promise<void>;
  onBeforeReloadToast: () => void;
  pollIntervalMs?: number;
  reloadDelayMs?: number;
}

const DEFAULT_POLL_INTERVAL_MS = 30_000;
const DEFAULT_RELOAD_DELAY_MS = 1_500;
const MIN_FOCUS_CHECK_GAP_MS = 5_000;

export function useAutoUpdate({
  flushWrites,
  onBeforeReloadToast,
  pollIntervalMs = DEFAULT_POLL_INTERVAL_MS,
  reloadDelayMs = DEFAULT_RELOAD_DELAY_MS,
}: UseAutoUpdateOptions): void {
  const flushWritesRef = useRef(flushWrites);
  const onToastRef = useRef(onBeforeReloadToast);
  const updatingRef = useRef(false);
  const lastCheckAtRef = useRef(0);
  const reloadTimerRef = useRef<number | null>(null);

  flushWritesRef.current = flushWrites;
  onToastRef.current = onBeforeReloadToast;

  useEffect(() => {
    const currentVersion =
      typeof __APP_VERSION__ !== 'undefined' ? String(__APP_VERSION__).trim() : '';

    async function triggerSafeReload() {
      if (updatingRef.current) return;
      updatingRef.current = true;

      try {
        await Promise.race([
          flushWritesRef.current(),
          new Promise<void>((resolve) => {
            window.setTimeout(resolve, 1_200);
          }),
        ]);
      } catch {
        // Non-blocking fallback if Firestore is temporarily offline
      }

      onToastRef.current();

      reloadTimerRef.current = window.setTimeout(() => {
        window.location.reload();
      }, reloadDelayMs);
    }

    async function checkVersion(force = false) {
      if (updatingRef.current || !currentVersion) return;

      const now = Date.now();
      if (!force && now - lastCheckAtRef.current < MIN_FOCUS_CHECK_GAP_MS) {
        return;
      }
      lastCheckAtRef.current = now;

      try {
        const res = await fetch(`/version.json?t=${now}`, {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            Pragma: 'no-cache',
          },
        });

        if (!res.ok) return;

        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) return;

        const data = (await res.json()) as { version?: unknown };
        const serverVersion =
          typeof data?.version === 'string' ? data.version.trim() : '';

        if (serverVersion && serverVersion !== currentVersion) {
          void triggerSafeReload();
        }
      } catch {
        // Ignore transient network errors while polling
      }
    }

    function handleVisibilityOrFocus() {
      if (document.visibilityState && document.visibilityState !== 'visible') {
        return;
      }
      void checkVersion(false);
    }

    function handlePreloadError(event: Event) {
      event.preventDefault();
      void triggerSafeReload();
    }

    const intervalId = window.setInterval(() => {
      void checkVersion(true);
    }, pollIntervalMs);

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('vite:preloadError', handlePreloadError);

    return () => {
      window.clearInterval(intervalId);
      if (reloadTimerRef.current !== null) {
        window.clearTimeout(reloadTimerRef.current);
      }
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('vite:preloadError', handlePreloadError);
    };
  }, [pollIntervalMs, reloadDelayMs]);
}

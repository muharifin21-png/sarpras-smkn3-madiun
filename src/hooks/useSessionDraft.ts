import { useCallback, useEffect, useState } from 'react';

export function readSessionJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      fallback &&
      typeof fallback === 'object' &&
      !Array.isArray(fallback)
    ) {
      return { ...fallback, ...parsed };
    }
    return parsed as T;
  } catch {
    return fallback;
  }
}

export function writeSessionJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function removeSessionKey(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

export function useSessionDraft<T extends Record<string, unknown>>(
  storageKey: string,
  initialValue: T
) {
  const [draft, setDraft] = useState<T>(() =>
    readSessionJson<T>(storageKey, initialValue)
  );

  useEffect(() => {
    setDraft(readSessionJson<T>(storageKey, initialValue));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  useEffect(() => {
    writeSessionJson(storageKey, draft);
  }, [storageKey, draft]);

  const updateDraft = useCallback((patch: Partial<T>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetDraft = useCallback(
    (nextValue?: T) => {
      const valueToSet = nextValue ?? initialValue;
      setDraft(valueToSet);
      removeSessionKey(storageKey);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [storageKey]
  );

  return { draft, setDraft, updateDraft, resetDraft };
}

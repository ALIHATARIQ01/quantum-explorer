import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export const STORAGE_KEY = 'quantum-explorer:progress:v1';

export interface ProgressData {
  completed: number[];
}

/** Read progress from localStorage. Any failure (private mode, bad JSON) yields empty progress. */
export function loadProgress(): ProgressData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { completed: [] };
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && Array.isArray((parsed as ProgressData).completed)) {
      return { completed: (parsed as ProgressData).completed.filter((x): x is number => Number.isInteger(x)) };
    }
  } catch {
    /* storage unavailable or corrupted: fall through */
  }
  return { completed: [] };
}

export function saveProgress(data: ProgressData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    /* storage full or blocked: progress just won't persist */
  }
}

interface ProgressContextValue {
  completed: Set<number>;
  markComplete: (lessonId: number) => void;
  reset: () => void;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [completed, setCompleted] = useState<number[]>(() => loadProgress().completed);

  const markComplete = useCallback((id: number) => {
    setCompleted((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id].sort((a, b) => a - b);
      saveProgress({ completed: next });
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    saveProgress({ completed: [] });
    setCompleted([]);
  }, []);

  const value = useMemo(() => ({ completed: new Set(completed), markComplete, reset }), [completed, markComplete, reset]);
  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressContextValue {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used inside ProgressProvider');
  return ctx;
}

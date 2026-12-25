import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { getSetting, setSetting } from '@/store/progressStore';

export function useSavedChoice<T extends string>(key: string, parseChoice: (value: string | null) => T, fallback: T, onLoad?: (choice: T) => void) {
  const [choice, setChoiceState] = useState<T>(fallback);
  const [loaded, setLoaded] = useState(false);

  const applyInitialChoice = useEffectEvent((value: T) => onLoad?.(value));
  useEffect(() => {
    let live = true;
    getSetting(key)
      .then(parseChoice)
      .catch(() => fallback)
      .then((c) => {
        if (!live) return;
        applyInitialChoice(c);
        setChoiceState(c);
        setLoaded(true);
      });
    return () => {
      live = false;
    };
  }, [key, parseChoice, fallback]);

  const setChoice = useCallback((next: T) => {
    setChoiceState(next);
    void setSetting(key, next);
  }, [key]);
  const resetChoice = useCallback(() => setChoiceState(fallback), [fallback]);

  return { choice, loaded, setChoice, resetChoice };
}

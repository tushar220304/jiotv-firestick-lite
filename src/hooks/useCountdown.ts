import { useState, useEffect, useCallback, useMemo } from 'react';

export function useCountdown(initialValue: number | null) {
  const [countdown, setCountdown] = useState(initialValue);

  useEffect(() => {
    if (countdown === null || countdown <= 0) {
      if (countdown !== null && countdown <= 0) {
        setCountdown(null);
      }
      return;
    }
    const timer = setTimeout(() => setCountdown(c => (c !== null ? c - 1 : null)), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const start = useCallback((value: number) => {
    setCountdown(value);
  }, []);

  const cancel = useCallback(() => {
    setCountdown(null);
  }, []);

  const isActive = countdown !== null && countdown > 0;

  return useMemo(
    () => ({ countdown, start, cancel, isActive }),
    [countdown, start, cancel, isActive],
  );
}

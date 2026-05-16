import { useState, useEffect, useRef } from 'react';
import { focusEmitter } from '../utils/focusEmitter';

/**
 * Subscribe a single card to grid focus changes.
 * Only triggers a re-render when THIS card gains or loses focus.
 * Pass index = -1 to disable (hook is always called, but does nothing).
 */
export function useGridFocused(index: number) {
  const [focused, setFocused] = useState(false);
  const indexRef = useRef(index);
  indexRef.current = index;

  const disabled = index < 0;

  useEffect(() => {
    if (disabled) return;

    // Reset focus state when index changes (card recycled by FlatList)
    setFocused(false);

    return focusEmitter.subscribe((prev, next) => {
      const i = indexRef.current;
      if (i === next) setFocused(true);
      else if (i === prev) setFocused(false);
    });
  }, [disabled, index]);

  return disabled ? false : focused;
}

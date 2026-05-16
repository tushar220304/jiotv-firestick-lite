import { useEffect, useCallback, useRef } from 'react';
import { DeviceEventEmitter, Platform, FlatList } from 'react-native';
import { focusEmitter } from '../utils/focusEmitter';

/**
 * Grid-based TV D-pad navigation for React Native.
 * Uses a lightweight event emitter instead of React state so that
 * only the previously-focused and newly-focused cards re-render.
 */

const DIR_MAP: Record<number, string> = {
  19: 'up',
  20: 'down',
  21: 'left',
  22: 'right',
};

const ENTER_CODES = new Set([23, 66, 160]);

type Config = {
  itemCount: number;
  numColumns: number;
  onSelect: (index: number) => void;
  onExitUp?: () => void;
  rowHeight: number;
  flatListRef: React.RefObject<FlatList>;
  enabled?: boolean;
};

export function useTVGridNav({
  itemCount,
  numColumns,
  onSelect,
  onExitUp,
  rowHeight,
  flatListRef,
  enabled = true,
}: Config) {
  // All state lives in refs — no React state, no parent re-renders
  const focusedRef = useRef(0);
  const itemCountRef = useRef(itemCount);
  const numColumnsRef = useRef(numColumns);
  const rowHeightRef = useRef(rowHeight);
  const onSelectRef = useRef(onSelect);
  const onExitUpRef = useRef(onExitUp);
  const flatListRefRef = useRef(flatListRef);
  const enabledRef = useRef(enabled);

  // Keep refs in sync
  useEffect(() => { itemCountRef.current = itemCount; }, [itemCount]);
  useEffect(() => { numColumnsRef.current = numColumns; }, [numColumns]);
  useEffect(() => { rowHeightRef.current = rowHeight; }, [rowHeight]);
  useEffect(() => { onSelectRef.current = onSelect; }, [onSelect]);
  useEffect(() => { onExitUpRef.current = onExitUp; }, [onExitUp]);
  useEffect(() => { flatListRefRef.current = flatListRef; }, [flatListRef]);
  useEffect(() => { enabledRef.current = enabled; }, [enabled]);

  const scrollToRow = useCallback((index: number) => {
    const fl = flatListRefRef.current?.current;
    if (fl && rowHeightRef.current > 0) {
      const row = Math.floor(index / numColumnsRef.current);
      const offset = Math.max(0, row * rowHeightRef.current - rowHeightRef.current * 0.5);
      fl.scrollToOffset({ offset, animated: true });
    }
  }, []);

  const moveFocus = useCallback((newIndex: number) => {
    const prev = focusedRef.current;
    focusedRef.current = newIndex;
    focusEmitter.emit(prev, newIndex);
    scrollToRow(newIndex);
  }, [scrollToRow]);

  // Single listener — set up once, never torn down until unmount
  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const subscription = DeviceEventEmitter.addListener('onTVKeyDown', (evt) => {
      if (!enabledRef.current) return;

      const keyCode: number = evt?.keyCode ?? 0;
      const direction = DIR_MAP[keyCode];
      const count = itemCountRef.current;
      const cols = numColumnsRef.current;
      const current = focusedRef.current;

      if (direction && count > 0) {
        const col = current % cols;
        const row = Math.floor(current / cols);
        const totalRows = Math.ceil(count / cols);
        let next = current;

        switch (direction) {
          case 'right':
            if (col < cols - 1 && current + 1 < count) next = current + 1;
            break;
          case 'left':
            if (col > 0) next = current - 1;
            break;
          case 'down':
            if (row < totalRows - 1) next = Math.min(current + cols, count - 1);
            break;
          case 'up':
            if (row > 0) {
              next = current - cols;
            } else {
              onExitUpRef.current?.();
              return;
            }
            break;
        }

        if (next !== current) {
          const prev = focusedRef.current;
          focusedRef.current = next;
          focusEmitter.emit(prev, next);
          // Scroll in the next frame to avoid batching issues
          requestAnimationFrame(() => {
            scrollToRow(next);
          });
        }
        return;
      }

      if (ENTER_CODES.has(keyCode) && count > 0) {
        onSelectRef.current(focusedRef.current);
      }
    });

    return () => subscription.remove();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Reset focused index when item count shrinks (e.g. filter applied)
  useEffect(() => {
    if (focusedRef.current >= itemCount && itemCount > 0) {
      moveFocus(0);
    }
  }, [itemCount, moveFocus]);

  // Set focus programmatically
  const setFocus = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(index, itemCountRef.current - 1));
      moveFocus(clamped);
    },
    [moveFocus],
  );

  return { setFocus };
}

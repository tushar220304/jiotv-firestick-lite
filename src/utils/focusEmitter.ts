/**
 * Lightweight focus event emitter for TV grid navigation.
 * Cards subscribe to focus changes and only re-render when
 * their own focus status changes (prev or next index matches).
 */

type FocusListener = (prev: number, next: number) => void;

const listeners = new Set<FocusListener>();

export const focusEmitter = {
  emit(prev: number, next: number) {
    listeners.forEach(fn => fn(prev, next));
  },
  subscribe(fn: FocusListener) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
};

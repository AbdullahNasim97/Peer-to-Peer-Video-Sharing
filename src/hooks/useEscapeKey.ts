import { useEffect, useRef } from 'react';

/**
 * Calls `onEscape` when the Escape key is pressed while `active` is true.
 * Only the most recently activated listener fires, so stacked dialogs
 * close one at a time from the top.
 */
const stack: Array<{ current: () => void }> = [];

function handleKeyDown(e: KeyboardEvent) {
  if (e.key !== 'Escape' || stack.length === 0) return;
  e.stopPropagation();
  stack[stack.length - 1].current();
}

export function useEscapeKey(onEscape: () => void, active = true) {
  const ref = useRef(onEscape);
  useEffect(() => {
    ref.current = onEscape;
  });

  useEffect(() => {
    if (!active) return;
    const entry = { current: () => ref.current() };
    if (stack.length === 0) document.addEventListener('keydown', handleKeyDown);
    stack.push(entry);
    return () => {
      const i = stack.indexOf(entry);
      if (i !== -1) stack.splice(i, 1);
      if (stack.length === 0) document.removeEventListener('keydown', handleKeyDown);
    };
  }, [active]);
}

import { useCallback } from 'react';

/**
 * Provides a toggle-fullscreen function for a given element ID.
 */
export function useFullscreen(elementId: string) {
  const toggleFullscreen = useCallback(() => {
    const el = document.getElementById(elementId);
    if (!el) return;

    if (!document.fullscreenElement) {
      el.requestFullscreen().catch(err =>
        console.error(`[Fullscreen] Failed: ${err.message}`)
      );
    } else {
      document.exitFullscreen();
    }
  }, [elementId]);

  return { toggleFullscreen };
}

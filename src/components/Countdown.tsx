import { useState, useEffect } from 'react';

interface CountdownProps {
  /** Unix timestamp (ms) when the ban expires */
  expiry: number;
  /** Called when countdown reaches zero */
  onComplete: () => void;
}

/**
 * Displays a MM:SS countdown to a future timestamp.
 * Calls `onComplete` when expired.
 */
export function Countdown({ expiry, onComplete }: CountdownProps) {
  const [timeLeft, setTimeLeft] = useState(() => Math.max(0, Math.round((expiry - Date.now()) / 1000)));

  useEffect(() => {
    if (timeLeft <= 0) {
      onComplete();
      return;
    }
    const timer = setInterval(() => {
      const next = Math.max(0, Math.round((expiry - Date.now()) / 1000));
      setTimeLeft(next);
      if (next <= 0) {
        clearInterval(timer);
        onComplete();
      }
    }, 1000);
    return () => clearInterval(timer);
  // onComplete intentionally excluded to avoid restarting timer if parent re-renders
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expiry]);

  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;
  return <span>{mins}:{secs.toString().padStart(2, '0')}</span>;
}

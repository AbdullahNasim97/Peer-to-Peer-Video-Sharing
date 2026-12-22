/**
 * Formats a raw bitrate in bits-per-second to a human-readable string.
 */
export function formatBitrate(bps: number): string {
  if (bps > 1_000_000) return `${(bps / 1_000_000).toFixed(2)} Mbps`;
  if (bps > 1_000) return `${(bps / 1_000).toFixed(1)} Kbps`;
  return `${bps} bps`;
}

/** A lobby user's name; people who have not picked one get a short id so they can be told apart. */
export function displayName({ id, name }: { id: string; name: string }): string {
  return name && name !== 'Anonymous' ? name : `Unnamed device #${id.slice(0, 4)}`;
}

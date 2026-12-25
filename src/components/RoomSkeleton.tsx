/** Shown while a room link is being opened, in the shape of the room itself. */
export function RoomSkeleton({ name }: { name: string }) {
  return (
    <div className="host-dashboard with-sidebar room-skeleton" role="status">
      <div className="dashboard-card video-preview">
        <div className="video-placeholder skeleton-block">
          <span className="loading-label"><span className="spinner" aria-hidden="true" />Joining {name}…</span>
        </div>
        <div className="bottom-controls" aria-hidden="true">
          <div className="skeleton-line tall" style={{ width: 110 }} />
          <div className="skeleton-line tall" style={{ width: 160 }} />
        </div>
      </div>
      <div className="room-sidebar" aria-hidden="true">
        <div className="dashboard-card skeleton-side">
          {[70, 55, 62].map((w) => <div key={w} className="skeleton-line" style={{ width: `${w}%` }} />)}
        </div>
      </div>
    </div>
  );
}

import React, { createContext, useContext, useState, useCallback } from 'react';
import { X, CheckCircle, AlertCircle, Info, Bell } from 'lucide-react';

type NotificationType = 'success' | 'error' | 'info' | 'warning';

interface Notification {
  id: string;
  type: NotificationType;
  message: string;
}

interface NotificationContextType {
  notify: (message: string, type?: NotificationType) => void;
}

const TOAST_DURATION: Record<NotificationType, number> = { success: 4000, info: 4000, warning: 5000, error: 6500 };

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const recentNotificationsRef = React.useRef<Map<string, number>>(new Map());

  const notify = useCallback((message: string, type: NotificationType = 'info') => {
    const key = `${type}:${message}`;
    const now = Date.now();
    const lastTime = recentNotificationsRef.current.get(key) || 0;

    // Debounce duplicate toast messages within 1200ms
    if (now - lastTime < 1200) {
      return;
    }
    recentNotificationsRef.current.set(key, now);

    const id = Math.random().toString(36).substring(2, 9);
    setNotifications((prev) => [...prev, { id, type, message }]);
    
    // Errors stay longer so they can be read; the CSS countdown bar uses the same duration
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, TOAST_DURATION[type]);
  }, []);

  return (
    <NotificationContext.Provider value={{ notify }}>
      {children}
      <div className="notification-container" role="region" aria-label="Notifications">
        {notifications.map((n) => (
          <div
            key={n.id}
            className={`notification-toast ${n.type}`}
            role={n.type === 'error' ? 'alert' : 'status'}
            style={{ '--toast-duration': `${TOAST_DURATION[n.type]}ms` } as React.CSSProperties}
          >
            <div className="icon">
              {n.type === 'success' && <CheckCircle size={18} />}
              {n.type === 'error' && <AlertCircle size={18} />}
              {n.type === 'info' && <Info size={18} />}
              {n.type === 'warning' && <Bell size={18} />}
            </div>
            <div className="message">{n.message}</div>
            <button className="close-btn" aria-label="Dismiss notification" onClick={() => setNotifications((prev) => prev.filter((nt) => nt.id !== n.id))}>
              <X size={14} />
            </button>
            <span className="toast-timer" aria-hidden="true" />
          </div>
        ))}
      </div>
    </NotificationContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useNotification = () => {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotification must be used within a NotificationProvider');
  return context;
};

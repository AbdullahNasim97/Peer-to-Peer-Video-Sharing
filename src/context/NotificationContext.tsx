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
    
    // Auto-remove after 4 seconds
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, 4000);
  }, []);

  return (
    <NotificationContext.Provider value={{ notify }}>
      {children}
      <div className="notification-container">
        {notifications.map((n) => (
          <div key={n.id} className={`notification-toast ${n.type}`}>
            <div className="icon">
              {n.type === 'success' && <CheckCircle size={18} />}
              {n.type === 'error' && <AlertCircle size={18} />}
              {n.type === 'info' && <Info size={18} />}
              {n.type === 'warning' && <Bell size={18} />}
            </div>
            <div className="message">{n.message}</div>
            <button className="close-btn" onClick={() => setNotifications((prev) => prev.filter((nt) => nt.id !== n.id))}>
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </NotificationContext.Provider>
  );
};

export const useNotification = () => {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotification must be used within a NotificationProvider');
  return context;
};

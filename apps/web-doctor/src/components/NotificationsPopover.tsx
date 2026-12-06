import React from 'react';
import type { NotificationItem } from '@dental/shared';
import { Bell, Check, X } from 'lucide-react';

interface Props {
  notifications: NotificationItem[];
  open: boolean;
  onToggle: () => void;
  onMarkRead: (id: string) => Promise<void>;
  onRefresh: () => void;
}

export const NotificationsPopover: React.FC<Props> = ({
  notifications,
  open,
  onToggle,
  onMarkRead,
  onRefresh,
}) => {
  const unread = notifications.filter((n) => !n.isRead).length;

  return (
    <div style={{ position: 'relative' }}>
      <button type="button" className="doc-bell-btn" onClick={onToggle} title="Live Notifications & Sync">
        <Bell size={17} color="#0f2933" />
        {unread > 0 && <span className="doc-bell-dot">{unread}</span>}
      </button>

      {open && (
        <div
          className="card"
          style={{
            position: 'absolute',
            right: 0,
            top: 46,
            width: 340,
            maxHeight: 400,
            overflowY: 'auto',
            zIndex: 70,
            padding: 14,
            boxShadow: '0 18px 40px rgba(15, 23, 42, 0.16)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <strong style={{ fontSize: '0.92rem' }}>Live Clinic Feed ({unread} unread)</strong>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="mini-pill" onClick={onRefresh}>Sync</button>
              <button type="button" className="mini-pill" onClick={onToggle}><X size={12} /></button>
            </div>
          </div>

          {notifications.length === 0 ? (
            <div style={{ fontSize: '0.84rem', color: '#64748b', padding: '12px 0' }}>No notifications yet.</div>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {notifications.slice(0, 12).map((n) => (
                <div
                  key={n.id}
                  style={{
                    padding: 10,
                    borderRadius: 10,
                    background: n.isRead ? '#f8fafc' : '#f0fdfa',
                    border: '1px solid',
                    borderColor: n.isRead ? '#e2e8f0' : '#99f6e4',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                    <strong style={{ fontSize: '0.82rem', color: '#0f2933' }}>{n.title}</strong>
                    {!n.isRead && (
                      <button
                        type="button"
                        className="mini-pill"
                        onClick={() => onMarkRead(n.id)}
                        title="Mark read"
                      >
                        <Check size={11} />
                      </button>
                    )}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: 3 }}>{n.body}</div>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: 4 }}>
                    {new Date(n.createdAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

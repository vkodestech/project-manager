'use client';

import { useEffect, useState } from 'react';
import { Icon } from './icons';

interface Notification {
  readonly id: string;
  readonly title: string;
  readonly content: string;
}

type Status = 'loading' | 'ready' | 'error';

function fetchList(): Promise<Notification[]> {
  return fetch('/api/notifications', {
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  })
    .then((response) => {
      if (!response.ok) throw new Error('failed');
      return response.json();
    })
    .then((data: unknown) => {
      if (
        data !== null &&
        typeof data === 'object' &&
        'items' in data &&
        Array.isArray((data as { items: unknown }).items)
      ) {
        return (data as { items: Notification[] }).items;
      }
      return [];
    });
}

export function NotificationPanel({ onClose }: { readonly onClose: () => void }) {
  const [status, setStatus] = useState<Status>('loading');
  const [list, setList] = useState<Notification[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetchList()
      .then((items) => {
        if (cancelled) return;
        setList(items);
        setStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function tryReload() {
    setStatus('loading');
    fetchList()
      .then((items) => {
        setList(items);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  }

  return (
    <div className="popover-panel notification-panel" id="panel-notifications" role="region" aria-label="Notifications">
      <div className="notification-header">
        <div>
          <p className="eyebrow">Inbox</p>
          <h2>Notifications</h2>
        </div>
        <button type="button" className="icon-button small" onClick={onClose} aria-label="Close notifications">
          <Icon name="x" size={16} />
        </button>
      </div>
      <div className="notification-content">
        {status === 'loading' ? (
          <div className="notification-empty" role="status">
            <span className="sr-only">Loading notifications...</span>
            <span className="skeleton" aria-hidden="true" />
            <span className="skeleton" aria-hidden="true" />
            <span className="skeleton short" aria-hidden="true" />
          </div>
        ) : null}

        {status === 'error' ? (
          <div className="notification-empty" role="alert">
            <span className="notification-empty-icon" aria-hidden="true">
              <Icon name="alert" size={20} />
            </span>
            <strong>Failed to load notifications</strong>
            <p>Check your connection and try again.</p>
            <button type="button" className="button button-small" onClick={tryReload}>
              Try again
            </button>
          </div>
        ) : null}

        {status === 'ready' && list.length === 0 ? (
          <div className="notification-empty">
            <span className="notification-empty-icon" aria-hidden="true">
              <Icon name="bell" size={20} />
            </span>
            <strong>No notifications yet</strong>
            <p>Notifications about team invitations and important updates will appear here.</p>
          </div>
        ) : null}

        {status === 'ready' && list.length > 0 ? (
          <ul className="notification-list">
            {list.map((item) => (
              <li key={item.id} className="notification-item">
                <strong>{item.title}</strong>
                <p>{item.content}</p>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

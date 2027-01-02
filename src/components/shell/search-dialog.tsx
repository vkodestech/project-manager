'use client';

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Icon, type IconName } from './icons';
import { cn } from './format';

export interface SearchItem {
  readonly id: string;
  readonly title: string;
  readonly sub: string;
  readonly href: string;
  readonly group: 'Pages' | 'Projects';
  readonly icon: IconName;
}

interface Props {
  readonly open: boolean;
  readonly close: () => void;
  readonly items: readonly SearchItem[];
}

/** Search dialog: combobox + listbox, Ctrl+K / '/', arrows, Enter, Escape. */
export function SearchDialog({ open, close, items }: Props) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const baseId = useId();
  const resultId = `${baseId}-results`;

  const result = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = q
      ? items.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.sub.toLowerCase().includes(q) ||
            item.group.toLowerCase().includes(q),
        )
      : items;
    return matches.slice(0, 20);
  }, [items, query]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setQuery('');
      setActive(0);
      d.showModal();
      requestAnimationFrame(() => inputRef.current?.focus());
    } else if (!open && d.open) {
      d.close();
    }
  }, [open]);

  const safeActive = result.length === 0 ? -1 : Math.min(Math.max(active, 0), result.length - 1);

  function select(item: SearchItem | undefined) {
    if (!item) return;
    close();
    router.push(item.href);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (result.length > 0) setActive((i) => (i + 1) % result.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (result.length > 0) setActive((i) => (i - 1 + result.length) % result.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      select(result[safeActive]);
    }
  }

  function onBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) close();
  }

  const activeId = safeActive >= 0 && result[safeActive] ? `${baseId}-option-${result[safeActive].id}` : undefined;
  const groupOrder: Array<SearchItem['group']> = ['Pages', 'Projects'];

  return (
    <dialog
      ref={ref}
      className="dlg dialog-modal dialog-lg search-dialog"
      aria-label="Search"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={onBackdrop}
      onClose={() => {
        if (open) close();
      }}
    >
      <div className="dialog-card search-card">
        <div className="search-header">
          <Icon name="search" size={18} />
          <input
            ref={inputRef}
            type="text"
            className="search-input"
            role="combobox"
            aria-label="Search projects or pages"
            aria-expanded="true"
            aria-controls={resultId}
            aria-autocomplete="list"
            aria-activedescendant={activeId}
            placeholder="Search projects or pages..."
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
          />
          <button type="button" className="icon-button small" onClick={close} aria-label="Close search">
            <Icon name="x" size={16} />
          </button>
        </div>

        <div className="search-content">
          {result.length === 0 ? (
            <p className="search-empty" role="status">
              No results for &ldquo;{query.trim()}&rdquo;. Try another keyword.
            </p>
          ) : (
            <ul id={resultId} role="listbox" aria-label="Search results" className="search-list">
              {groupOrder.map((group) => {
                const members = result.filter((item) => item.group === group);
                if (members.length === 0) return null;
                return (
                  <li key={group} role="presentation">
                    <p className="search-group">{group}</p>
                    <ul role="group" aria-label={group}>
                      {members.map((item) => {
                        const index = result.findIndex((h) => h.id === item.id);
                        const selected = index === safeActive;
                        return (
                          <li
                            key={item.id}
                            id={`${baseId}-option-${item.id}`}
                            role="option"
                            aria-selected={selected}
                            className={cn('search-option', selected && 'active')}
                            onMouseEnter={() => setActive(index)}
                            onMouseDown={(event) => {
                              event.preventDefault();
                              select(item);
                            }}
                          >
                            <span className="search-option-icon" aria-hidden="true">
                              <Icon name={item.icon} size={17} />
                            </span>
                            <span className="search-option-text">
                              <strong>{item.title}</strong>
                              <span>{item.sub}</span>
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <p className="search-footer">
          <span>
            <kbd className="kbd">↑</kbd>
            <kbd className="kbd">↓</kbd> select
          </span>
          <span>
            <kbd className="kbd">Enter</kbd> open
          </span>
          <span>
            <kbd className="kbd">Esc</kbd> close
          </span>
        </p>
      </div>
    </dialog>
  );
}

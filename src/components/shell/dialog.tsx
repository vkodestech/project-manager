'use client';

import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from 'react';
import { Icon } from './icons';
import { cn } from './format';

type Props = {
  readonly open: boolean;
  readonly close: () => void;
  readonly title: ReactNode;
  readonly description?: ReactNode;
  readonly footer?: ReactNode;
  readonly size?: 'sm' | 'md' | 'lg';
  readonly topLabel?: string;
  readonly children: ReactNode;
};

/**
 * Native <dialog>-based modal: focus is trapped, Escape closes it,
 * and the browser returns focus to the trigger element after closing.
 */
export function Dialog({
  open,
  close,
  title,
  description,
  footer,
  size = 'md',
  topLabel,
  children,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const idDesk = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);

  function onCancel(event: React.SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    close();
  }

  function onClickBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) close();
  }

  return (
    <dialog
      ref={ref}
      className={cn('dlg', 'dialog-modal', `dlg-${size}`)}
      aria-labelledby={titleId}
      aria-describedby={description ? idDesk : undefined}
      onCancel={onCancel}
      onClick={onClickBackdrop}
      onClose={() => {
        if (open) close();
      }}
    >
      <div className="dialog-card">
        <header className="dialog-header">
          <div className="dialog-title-wrap">
            {topLabel ? <p className="eyebrow">{topLabel}</p> : null}
            <h2 id={titleId} className="dialog-title">
              {title}
            </h2>
            {description ? (
              <p id={idDesk} className="dialog-description">
                {description}
              </p>
            ) : null}
          </div>
          <button type="button" className="icon-button dialog-close" onClick={close} aria-label="Close dialog">
            <Icon name="x" size={18} />
          </button>
        </header>
        <div className="dialog-content">{children}</div>
        {footer ? <footer className="dialog-footer">{footer}</footer> : null}
      </div>
    </dialog>
  );
}

'use client';

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { cn } from './format';
import { Icon } from './icons';
import { useDismiss } from './use-dismiss';

export interface SelectMenuOption {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
}

interface PanelPosition {
  readonly placement: 'top' | 'bottom';
  readonly left: number;
  readonly top?: number;
  readonly bottom?: number;
  readonly width: number;
  readonly maxHeight: number;
}

interface Props {
  /** ID for the trigger button, also used by an external `<label htmlFor>`. */
  readonly id: string;
  /** Name for the hidden input submitted with a GET/POST form. */
  readonly name?: string;
  readonly defaultValue?: string;
  /** Optional controlled value. When provided, the menu reflects this value only. */
  readonly value?: string;
  readonly options: readonly SelectMenuOption[];
  readonly labelledBy?: string;
  readonly ariaLabel?: string;
  readonly describedBy?: string;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly onChange?: (value: string) => void;
}

function enabledIndex(
  options: readonly SelectMenuOption[],
  start: number,
  step: 1 | -1,
): number {
  const total = options.length;
  if (total === 0) return -1;
  const first = ((start % total) + total) % total;
  for (let offset = 0; offset < total; offset += 1) {
    const index = (first + step * offset + total * total) % total;
    if (!options[index]?.disabled) return index;
  }
  return -1;
}

function focusableElements(): HTMLElement[] {
  const selector =
    'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  return Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(
    (element) =>
      element.tabIndex >= 0 &&
      element.getClientRects().length > 0 &&
      !element.hasAttribute('inert') &&
      element.getAttribute('aria-hidden') !== 'true',
  );
}

/**
 * Accessible select-only listbox styled with the VKBlue template menu rules.
 * Submits its value through a hidden input so existing GET forms keep working.
 */
export function SelectMenu({
  id,
  name,
  defaultValue = '',
  value: controlledValue,
  options,
  labelledBy,
  ariaLabel,
  describedBy,
  disabled = false,
  className,
  onChange,
}: Props) {
  const listId = useId();
  const valueId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const focusOnOpenRef = useRef(false);

  const [internalValue, setInternalValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [position, setPosition] = useState<PanelPosition | null>(null);

  const value = controlledValue ?? internalValue;
  const selectedIndex = options.findIndex((option) => option.value === value);
  const selectedOption = options[selectedIndex] ?? options[0];
  const selectedLabel = selectedOption?.label ?? '';

  const close = useCallback(() => setOpen(false), []);
  useDismiss(rootRef, open, close, triggerRef, panelRef);

  const computePosition = useCallback((): PanelPosition | null => {
    const trigger = triggerRef.current;
    if (!trigger) return null;
    const rect = trigger.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const margin = 8;
    const width = Math.min(rect.width, viewportWidth - margin * 2);
    const left = Math.min(
      Math.max(rect.left, margin),
      Math.max(margin, viewportWidth - width - margin),
    );
    const maxHeight = Math.min(320, viewportHeight * 0.6);
    const desiredHeight = Math.min(maxHeight, options.length * 48 + 12);
    const spaceBelow = viewportHeight - rect.bottom - margin * 2;
    const spaceAbove = rect.top - margin * 2;

    if (spaceBelow >= desiredHeight || spaceBelow >= spaceAbove) {
      return {
        placement: 'bottom',
        left,
        top: rect.bottom + margin,
        width,
        maxHeight: Math.max(120, Math.min(maxHeight, spaceBelow)),
      };
    }
    return {
      placement: 'top',
      left,
      bottom: viewportHeight - rect.top + margin,
      width,
      maxHeight: Math.max(120, Math.min(maxHeight, spaceAbove)),
    };
  }, [options.length]);

  useEffect(() => {
    if (!open) return;
    function updatePosition() {
      const next = computePosition();
      if (next) setPosition(next);
    }
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, computePosition]);

  useEffect(() => {
    if (!open || !focusOnOpenRef.current) return;
    focusOnOpenRef.current = false;
    optionRefs.current[activeIndex]?.focus();
  }, [open, activeIndex]);

  function openMenu(startIndex: number, step: 1 | -1 = 1) {
    if (disabled || options.length === 0) return;
    const target = enabledIndex(options, startIndex, step);
    if (target < 0) return;
    const nextPosition = computePosition();
    if (!nextPosition) return;
    focusOnOpenRef.current = true;
    setActiveIndex(target);
    setPosition(nextPosition);
    setOpen(true);
  }

  function moveActive(index: number) {
    if (index < 0) return;
    setActiveIndex(index);
    optionRefs.current[index]?.focus();
  }

  function choose(option: SelectMenuOption, index: number) {
    if (option.disabled) return;
    const changed = option.value !== value;
    if (controlledValue === undefined) setInternalValue(option.value);
    setActiveIndex(index);
    close();
    triggerRef.current?.focus();
    if (changed) onChange?.(option.value);
  }

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (open) return;
    if (
      event.key !== 'ArrowDown' &&
      event.key !== 'ArrowUp' &&
      event.key !== 'Home' &&
      event.key !== 'End'
    ) {
      return;
    }
    event.preventDefault();
    if (event.key === 'ArrowDown') {
      openMenu(selectedIndex >= 0 ? selectedIndex : 0);
    } else if (event.key === 'ArrowUp') {
      openMenu(selectedIndex > 0 ? selectedIndex - 1 : options.length - 1, -1);
    } else if (event.key === 'Home') {
      openMenu(0);
    } else {
      openMenu(options.length - 1, -1);
    }
  }

  function onMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveActive(enabledIndex(options, activeIndex + 1, 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveActive(enabledIndex(options, activeIndex - 1, -1));
    } else if (event.key === 'Home') {
      event.preventDefault();
      moveActive(enabledIndex(options, 0, 1));
    } else if (event.key === 'End') {
      event.preventDefault();
      moveActive(enabledIndex(options, options.length - 1, -1));
    } else if (event.key === 'Tab') {
      event.preventDefault();
      const trigger = triggerRef.current;
      if (!trigger) return;
      const root = rootRef.current;
      const panel = panelRef.current;
      const candidates = focusableElements().filter(
        (element) =>
          element === trigger || (!root?.contains(element) && !panel?.contains(element)),
      );
      const triggerIndex = candidates.indexOf(trigger);
      const target =
        triggerIndex >= 0
          ? candidates[triggerIndex + (event.shiftKey ? -1 : 1)]
          : undefined;
      close();
      if (target) target.focus();
      else trigger.blur();
    }
  }

  const panelStyle: CSSProperties | null = position
    ? {
        position: 'fixed',
        left: position.left,
        top: position.top,
        bottom: position.bottom,
        width: position.width,
        maxHeight: position.maxHeight,
      }
    : null;

  return (
    <div ref={rootRef} className={cn('select-menu', className)}>
      {name ? <input type="hidden" name={name} value={value} disabled={disabled} /> : null}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className="select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-labelledby={labelledBy ? `${labelledBy} ${valueId}` : undefined}
        aria-label={labelledBy ? undefined : ariaLabel}
        aria-describedby={describedBy}
        disabled={disabled}
        title={selectedLabel}
        onClick={() => (open ? close() : openMenu(selectedIndex >= 0 ? selectedIndex : 0))}
        onKeyDown={onTriggerKeyDown}
      >
        <span id={valueId} className="select-value">
          {selectedLabel}
        </span>
        <Icon name="chevronDown" size={16} />
      </button>

      {open && position && panelStyle
        ? createPortal(
            <div
              ref={panelRef}
              id={listId}
              className="select-panel"
              role="listbox"
              aria-labelledby={labelledBy}
              aria-label={labelledBy ? undefined : ariaLabel}
              data-placement={position.placement}
              style={panelStyle}
              onKeyDown={onMenuKeyDown}
            >
              {options.map((option, index) => {
                const selected = option.value === value;
                return (
                  <button
                    key={option.value}
                    ref={(element) => {
                      optionRefs.current[index] = element;
                    }}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    tabIndex={index === activeIndex ? 0 : -1}
                    className="select-option"
                    disabled={option.disabled}
                    onClick={() => choose(option, index)}
                    onMouseEnter={() => {
                      if (!option.disabled) setActiveIndex(index);
                    }}
                  >
                    <span className="select-option-label">{option.label}</span>
                    {selected ? <Icon name="check" size={16} /> : null}
                  </button>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

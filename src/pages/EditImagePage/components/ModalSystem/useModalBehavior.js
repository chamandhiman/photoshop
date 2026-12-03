import { useEffect, useRef } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * Shared accessible modal behavior:
 * - Focus trapping (for blocking dialogs) and restoring trigger focus on close
 * - Enter submission support (when provided and focus is not inside SELECT/TEXTAREA/BUTTON)
 * - Escape key support: respects preventEscapeClose so dialogs requiring explicit Cancel/Close stay safe
 */
export function useModalBehavior({
  isOpen,
  dialogRef,
  trapFocus = false,
  preventEscapeClose = true,
  onEscape,
  onEnter,
  capture = true,
} = {}) {
  const previousFocusRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement;
    return () => {
      const prev = previousFocusRef.current;
      if (prev && typeof prev.focus === 'function' && document.contains(prev)) {
        try {
          prev.focus({ preventScroll: true });
        } catch {
          // ignore focus restoration failure
        }
      }
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (preventEscapeClose) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        if (onEscape) {
          e.preventDefault();
          e.stopPropagation();
          onEscape();
        }
        return;
      }

      if (e.key === 'Enter' && onEnter) {
        const tag = e.target?.tagName;
        if (tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
        e.preventDefault();
        e.stopPropagation();
        onEnter(e);
        return;
      }

      if (e.key === 'Tab' && trapFocus && dialogRef?.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null || el === document.activeElement);

        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first || !dialogRef.current.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !dialogRef.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, capture);
    return () => window.removeEventListener('keydown', handleKeyDown, capture);
  }, [isOpen, dialogRef, trapFocus, preventEscapeClose, onEscape, onEnter, capture]);
}

export default useModalBehavior;

import React from 'react';
import {
  CopyPlus,
  Copy,
  ClipboardPaste,
  Trash2,
  Lock,
  Unlock,
  MoreHorizontal,
} from 'lucide-react';
import styles from './MobileObjectActionsBar.module.css';

export const MobileObjectActionsBar = React.memo(function MobileObjectActionsBar({
  selectedLayer,
  totalLayers = 0,
  hidden = false,
  hasClipboardContent = false,
  onDuplicate,
  onCopy,
  onPaste,
  onDelete,
  onToggleLock,
  onMore,
}) {
  if (hidden || !selectedLayer) {
    return null;
  }

  const isLocked = Boolean(selectedLayer.locked);
  const cannotDelete = isLocked || (Boolean(selectedLayer.isBackground) && totalLayers <= 1);

  const stopProp = (e) => {
    e.stopPropagation();
  };

  return (
    <div
      className={styles.mobileObjectActionsBar}
      role="toolbar"
      aria-label="Object Actions"
      data-testid="mobile-object-actions-bar"
      onPointerDown={stopProp}
      onMouseDown={stopProp}
      onTouchStart={stopProp}
      onClick={stopProp}
    >
      <button
        type="button"
        className={styles.actionBtn}
        onClick={() => onDuplicate?.(selectedLayer.id)}
        title="Duplicate Object"
        aria-label="Duplicate Object"
        data-testid="mobile-object-duplicate"
      >
        <CopyPlus size={16} aria-hidden="true" />
        <span>Duplicate</span>
      </button>

      <button
        type="button"
        className={styles.actionBtn}
        onClick={() => onCopy?.()}
        title="Copy Object"
        aria-label="Copy Object"
        data-testid="mobile-object-copy"
      >
        <Copy size={16} aria-hidden="true" />
        <span>Copy</span>
      </button>

      {hasClipboardContent && (
        <button
          type="button"
          className={`${styles.actionBtn} ${styles.actionBtnPrimary}`}
          onClick={() => onPaste?.()}
          title="Paste"
          aria-label="Paste"
          data-testid="mobile-object-paste"
        >
          <ClipboardPaste size={16} aria-hidden="true" />
          <span>Paste</span>
        </button>
      )}

      <button
        type="button"
        className={`${styles.actionBtn} ${styles.actionBtnDanger}`}
        onClick={() => {
          if (!cannotDelete) {
            onDelete?.(selectedLayer.id);
          }
        }}
        disabled={cannotDelete}
        title={isLocked ? 'Unlock object before deleting' : 'Delete Object'}
        aria-label="Delete Object"
        data-testid="mobile-object-delete"
      >
        <Trash2 size={16} aria-hidden="true" />
        <span>Delete</span>
      </button>

      <button
        type="button"
        className={`${styles.actionBtn} ${isLocked ? styles.actionBtnActive : ''}`}
        onClick={() => onToggleLock?.(selectedLayer.id)}
        title={isLocked ? 'Unlock Object' : 'Lock Object'}
        aria-label={isLocked ? 'Unlock Object' : 'Lock Object'}
        aria-pressed={isLocked}
        data-testid="mobile-object-lock"
      >
        {isLocked ? (
          <Unlock size={16} aria-hidden="true" />
        ) : (
          <Lock size={16} aria-hidden="true" />
        )}
        <span>{isLocked ? 'Unlock' : 'Lock'}</span>
      </button>

      <button
        type="button"
        className={styles.actionBtn}
        onClick={() => onMore?.(selectedLayer.id)}
        title="More Object Options"
        aria-label="More Object Options"
        data-testid="mobile-object-more"
      >
        <MoreHorizontal size={16} aria-hidden="true" />
        <span>More</span>
      </button>
    </div>
  );
});

import React from 'react';
import { Eraser, Scissors, Copy, ClipboardPaste, XCircle } from 'lucide-react';
import { getSelectionBounds } from '../utils/selectionUtils';
import styles from './SelectionActionsBar.module.css';

export const SelectionActionsBar = React.memo(function SelectionActionsBar({
  activeSelection,
  zoom = 1,
  docWidth = 800,
  docHeight = 600,
  isCropTool = false,
  isTransformingSelection = false,
  hasClipboardContent = false,
  showStandalonePaste = false,
  onErase,
  onCut,
  onCopy,
  onPaste,
  onDeselect,
}) {
  const hasSel = Boolean(
    activeSelection && activeSelection.width > 0 && activeSelection.height > 0
  );
  const showPaste = Boolean(hasClipboardContent && (hasSel || showStandalonePaste));

  if (isCropTool || isTransformingSelection || (!hasSel && !showPaste)) {
    return null;
  }

  const effZoom = Math.max(0.1, zoom || 1);
  const displayW = Math.max(1, docWidth * effZoom);
  const displayH = Math.max(1, docHeight * effZoom);

  let left = Math.max(8, displayW / 2 - 48);
  let top = Math.max(8, displayH - 50);

  if (hasSel) {
    const bounds = getSelectionBounds(activeSelection, docWidth, docHeight) || activeSelection;
    const selLeft = (bounds.x || 0) * effZoom;
    const selTop = (bounds.y || 0) * effZoom;
    const selRight = ((bounds.x || 0) + (bounds.width || 0)) * effZoom;
    const selBottom = ((bounds.y || 0) + (bounds.height || 0)) * effZoom;

    const estBarW = showPaste ? 336 : 268;
    const estBarH = 38;
    const gap = 10;

    left = Math.max(
      8,
      Math.min(displayW - estBarW - 8, (selLeft + selRight) / 2 - estBarW / 2)
    );

    top = selBottom + gap;
    if (top + estBarH > displayH - 8) {
      const aboveTop = selTop - gap - estBarH;
      top = aboveTop >= 8 ? aboveTop : Math.max(8, displayH - estBarH - 8);
    }
  }

  const stopProp = (e) => {
    e.stopPropagation();
  };

  return (
    <div
      className={styles.selectionActionsBar}
      style={{ '--sel-bar-left': `${Math.round(left)}px`, '--sel-bar-top': `${Math.round(top)}px` }}
      role="toolbar"
      aria-label="Selection Actions"
      data-testid="selection-actions-bar"
      onPointerDown={stopProp}
      onMouseDown={stopProp}
      onTouchStart={stopProp}
      onClick={stopProp}
    >
      {hasSel && (
        <>
          <button
            type="button"
            className={styles.actionBtn}
            onClick={() => onErase?.()}
            title="Erase Selected Pixels (Delete)"
            data-testid="selection-action-erase"
          >
            <Eraser size={15} aria-hidden="true" />
            <span>Erase</span>
          </button>

          <button
            type="button"
            className={styles.actionBtn}
            onClick={() => onCut?.()}
            title="Cut Selection (Ctrl+X)"
            data-testid="selection-action-cut"
          >
            <Scissors size={15} aria-hidden="true" />
            <span>Cut</span>
          </button>

          <button
            type="button"
            className={styles.actionBtn}
            onClick={() => onCopy?.()}
            title="Copy Selection (Ctrl+C)"
            data-testid="selection-action-copy"
          >
            <Copy size={15} aria-hidden="true" />
            <span>Copy</span>
          </button>
        </>
      )}

      {showPaste && (
        <button
          type="button"
          className={`${styles.actionBtn} ${styles.actionBtnPaste}`}
          onClick={() => onPaste?.()}
          title="Paste Selection (Ctrl+V)"
          data-testid="selection-action-paste"
        >
          <ClipboardPaste size={15} aria-hidden="true" />
          <span>Paste</span>
        </button>
      )}

      {hasSel && (
        <button
          type="button"
          className={styles.actionBtn}
          onClick={() => onDeselect?.()}
          title="Deselect (Ctrl+D)"
          data-testid="selection-action-deselect"
        >
          <XCircle size={15} aria-hidden="true" />
          <span>Deselect</span>
        </button>
      )}
    </div>
  );
});

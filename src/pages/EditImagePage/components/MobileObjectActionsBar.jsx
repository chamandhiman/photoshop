import React, { useState, useRef, useEffect } from 'react';
import {
  CopyPlus,
  Copy,
  ClipboardPaste,
  Trash2,
  Lock,
  Unlock,
  MoreHorizontal,
  Pencil,
  FolderPlus,
  FolderMinus,
  ArrowUpToLine,
  ArrowDownToLine,
  Paintbrush,
  Sparkles,
  X,
} from 'lucide-react';
import { isProtectedBackgroundLayer, hasCopyableStyle } from '../utils/documentManager';
import styles from './MobileObjectActionsBar.module.css';

export const MobileObjectActionsBar = React.memo(function MobileObjectActionsBar({
  selectedLayer,
  selectedLayerIds = [],
  totalLayers = 0,
  layerIndex = -1,
  hasProtectedBackground = false,
  hidden = false,
  hasClipboardContent = false,
  hasCopiedStyle = false,
  onDuplicate,
  onCopy,
  onPaste,
  onDelete,
  onToggleLock,
  onRenameLayer,
  onGroupLayers,
  onUngroupLayers,
  onBringToFront,
  onSendToBack,
  onCopyStyle,
  onPasteStyle,
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const wrapRef = useRef(null);

  useEffect(() => {
    setMoreOpen(false);
    setRenameOpen(false);
  }, [selectedLayer?.id]);

  useEffect(() => {
    if (!moreOpen) return undefined;
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setMoreOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside, true);
    return () => document.removeEventListener('pointerdown', handleOutside, true);
  }, [moreOpen]);

  if (hidden || !selectedLayer || isProtectedBackgroundLayer(selectedLayer)) {
    return null;
  }

  const isLocked = Boolean(selectedLayer.locked);
  const cannotDelete = isLocked || (Boolean(selectedLayer.isBackground) && totalLayers <= 1);
  const canGroup = Array.isArray(selectedLayerIds) && selectedLayerIds.length >= 2;
  const canUngroup = Boolean(selectedLayer.type === 'group' || selectedLayer.isGroup);
  const canBringToFront = layerIndex >= 0 && layerIndex < totalLayers - 1;
  const minStackIndex = hasProtectedBackground ? 1 : 0;
  const canSendToBack = layerIndex > minStackIndex;
  const canCopyStyle = hasCopyableStyle(selectedLayer);
  const canPasteStyle = Boolean(hasCopiedStyle);

  const moreActions = [
    {
      id: 'rename',
      label: 'Rename Layer',
      icon: Pencil,
      onRun: () => {
        setRenameDraft(selectedLayer.name || '');
        setRenameOpen(true);
      },
    },
    ...(canGroup
      ? [
          {
            id: 'group',
            label: 'Group',
            icon: FolderPlus,
            onRun: () => onGroupLayers?.(),
          },
        ]
      : []),
    ...(canUngroup
      ? [
          {
            id: 'ungroup',
            label: 'Ungroup',
            icon: FolderMinus,
            onRun: () => onUngroupLayers?.(),
          },
        ]
      : []),
    ...(canBringToFront
      ? [
          {
            id: 'bring-to-front',
            label: 'Bring to Front',
            icon: ArrowUpToLine,
            onRun: () => onBringToFront?.(selectedLayer.id),
          },
        ]
      : []),
    ...(canSendToBack
      ? [
          {
            id: 'send-to-back',
            label: 'Send to Back',
            icon: ArrowDownToLine,
            onRun: () => onSendToBack?.(selectedLayer.id),
          },
        ]
      : []),
    ...(canCopyStyle
      ? [
          {
            id: 'copy-style',
            label: 'Copy Style',
            icon: Paintbrush,
            onRun: () => onCopyStyle?.(selectedLayer.id),
          },
        ]
      : []),
    ...(canPasteStyle
      ? [
          {
            id: 'paste-style',
            label: 'Paste Style',
            icon: Sparkles,
            onRun: () => onPasteStyle?.(selectedLayer.id),
          },
        ]
      : []),
  ];

  const stopProp = (e) => {
    e.stopPropagation();
  };

  const handleRenameSubmit = (e) => {
    e.preventDefault();
    const trimmed = renameDraft.trim();
    if (trimmed) {
      onRenameLayer?.(selectedLayer.id, trimmed);
    }
    setRenameOpen(false);
  };

  return (
    <div
      ref={wrapRef}
      className={styles.mobileObjectActionsWrap}
      onPointerDown={stopProp}
      onMouseDown={stopProp}
      onTouchStart={stopProp}
      onClick={stopProp}
    >
      {moreOpen && moreActions.length > 0 && (
        <div
          className={styles.moreMenuPopup}
          role="menu"
          aria-label="More Layer Actions"
          data-testid="mobile-object-more-menu"
        >
          {moreActions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                className={styles.moreMenuItem}
                onClick={() => {
                  setMoreOpen(false);
                  item.onRun?.();
                }}
                data-testid={`mobile-more-action-${item.id}`}
              >
                <Icon size={15} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {renameOpen && (
        <div
          className={styles.renameBackdrop}
          onClick={() => setRenameOpen(false)}
          data-testid="mobile-rename-layer-modal"
        >
          <form
            className={styles.renameDialog}
            onClick={stopProp}
            onSubmit={handleRenameSubmit}
          >
            <div className={styles.renameHeader}>
              <span>Rename Layer</span>
              <button
                type="button"
                className={styles.renameCloseBtn}
                onClick={() => setRenameOpen(false)}
                aria-label="Close"
              >
                <X size={15} />
              </button>
            </div>
            <input
              type="text"
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              className={styles.renameInput}
              placeholder="Layer name"
              autoFocus
              data-testid="mobile-rename-layer-input"
            />
            <div className={styles.renameActions}>
              <button
                type="button"
                className={styles.renameCancelBtn}
                onClick={() => setRenameOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={styles.renameSaveBtn}
                data-testid="mobile-rename-layer-save"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      <div
        className={styles.mobileObjectActionsBar}
        role="toolbar"
        aria-label="Object Actions"
        data-testid="mobile-object-actions-bar"
      >
        <button
          type="button"
          className={styles.actionBtn}
          onClick={() => {
            setMoreOpen(false);
            onDuplicate?.(selectedLayer.id);
          }}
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
          onClick={() => {
            setMoreOpen(false);
            onCopy?.();
          }}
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
            onClick={() => {
              setMoreOpen(false);
              onPaste?.();
            }}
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
            setMoreOpen(false);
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
          onClick={() => {
            setMoreOpen(false);
            onToggleLock?.(selectedLayer.id);
          }}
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

        {moreActions.length > 0 && (
          <button
            type="button"
            className={`${styles.actionBtn} ${moreOpen ? styles.actionBtnPrimary : ''}`}
            onClick={() => setMoreOpen((p) => !p)}
            title="More Object Options"
            aria-label="More Object Options"
            aria-expanded={moreOpen}
            data-testid="mobile-object-more"
          >
            <MoreHorizontal size={16} aria-hidden="true" />
            <span>More</span>
          </button>
        )}
      </div>
    </div>
  );
});

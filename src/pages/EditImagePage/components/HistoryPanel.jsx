import { useEffect, useRef } from 'react';
import { Undo2, Redo2, RotateCcw, Clock } from 'lucide-react';
import styles from './HistoryPanel.module.css';

export function HistoryPanel({
  history = [],
  historyIndex = -1,
  onJumpToHistory,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onResetOriginal,
  canReset,
}) {
  const activeItemRef = useRef(null);

  useEffect(() => {
    if (activeItemRef.current) {
      activeItemRef.current.scrollIntoView({ block: 'nearest' });
    }
  }, [historyIndex, history.length]);

  return (
    <div className={styles.historyContainer} data-testid="history-panel">
      {/* Header Bar */}
      <div className={styles.headerRow}>
        <div className={styles.titleWrap}>
          <span className={styles.panelTitle}>History</span>
          {history.length > 0 && (
            <span className={styles.historyBadge}>
              {Math.max(0, historyIndex + 1)}/{history.length}
            </span>
          )}
        </div>

        <div className={styles.historyActions}>
          <button
            type="button"
            className={styles.actionBtn}
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            data-testid="history-undo-btn"
          >
            <Undo2 size={13} />
          </button>
          <button
            type="button"
            className={styles.actionBtn}
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Y)"
            data-testid="history-redo-btn"
          >
            <Redo2 size={13} />
          </button>
          <button
            type="button"
            className={styles.actionBtn}
            onClick={onResetOriginal}
            disabled={!canReset}
            title="Reset to Original"
            data-testid="history-reset-btn"
          >
            <RotateCcw size={13} />
          </button>
        </div>
      </div>

      {/* History Timeline List */}
      <div className={styles.historyList} role="list">
        {history.length === 0 ? (
          <div className={styles.emptyState}>
            <Clock size={22} className={styles.emptyIcon} />
            <p>No history states yet</p>
          </div>
        ) : (
          history.map((entry, idx) => {
            const isCurrent = idx === historyIndex;
            const isFuture = idx > historyIndex;
            const label = entry.label || 'Edit';
            const dims = entry.width && entry.height ? ` (${entry.width}×${entry.height})` : '';

            return (
              <button
                key={`${entry.timestamp || idx}-${idx}`}
                ref={isCurrent ? activeItemRef : null}
                type="button"
                role="listitem"
                aria-current={isCurrent ? 'step' : undefined}
                data-testid={`history-item-${idx}`}
                data-history-current={isCurrent ? 'true' : 'false'}
                className={`${styles.historyItem} ${isCurrent ? styles.itemCurrent : ''} ${isFuture ? styles.itemFuture : ''}`}
                onClick={() => onJumpToHistory(idx)}
                title={`Restore step ${idx + 1}: ${label}${dims}`}
              >
                <span className={styles.stepIndicator}>
                  {isCurrent ? (
                    <span className={styles.activeDot} />
                  ) : (
                    <span className={styles.stepNum}>{idx + 1}</span>
                  )}
                </span>

                <span className={styles.itemLabel}>{label}</span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

export default HistoryPanel;

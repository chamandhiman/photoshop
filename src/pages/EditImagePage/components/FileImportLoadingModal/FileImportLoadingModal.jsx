import { useMemo, useRef } from 'react';
import { modalStyles, useModalBehavior } from '../ModalSystem';
import styles from './FileImportLoadingModal.module.css';

function DocumentBadgeIcon({ ext = 'PSD' }) {
  const displayExt = (ext || 'PSD').toUpperCase().slice(0, 4);

  return (
    <svg
      className={styles.fileIconSvg}
      width="46"
      height="54"
      viewBox="0 0 44 52"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M8 2H28L40 14V46C40 48.2091 38.2091 50 36 50H8C5.79086 50 4 48.2091 4 46V6C4 3.79086 5.79086 2 8 2Z"
        fill="#202239"
        stroke="#873BFA"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M28 2V14H40"
        stroke="#C43FE8"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="9" y="25" width="26" height="13" rx="4" fill="#873BFA" />
      <text
        x="22"
        y="34"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="7.5"
        fontWeight="bold"
        fontFamily="system-ui, -apple-system, sans-serif"
        letterSpacing="0.5"
      >
        {displayExt}
      </text>
    </svg>
  );
}

/**
 * File Import Loading Modal
 */
export function FileImportLoadingModal({
  isOpen,
  fileName = '',
  fileType = '',
  progress = 0,
  status = 'Parsing layers...',
  onCancel,
}) {
  const dialogRef = useRef(null);

  useModalBehavior({
    isOpen,
    dialogRef,
    trapFocus: true,
    preventEscapeClose: true,
  });

  const fileExt = useMemo(() => {
    if (fileType) {
      if (fileType.includes('psd') || fileType.includes('photoshop')) return 'PSD';
      if (fileType.includes('png')) return 'PNG';
      if (fileType.includes('jpeg') || fileType.includes('jpg')) return 'JPG';
      if (fileType.includes('webp')) return 'WEBP';
      if (fileType.includes('svg')) return 'SVG';
      if (fileType.includes('gif')) return 'GIF';
    }
    if (fileName && fileName.includes('.')) {
      const ext = fileName.split('.').pop();
      if (ext && ext.length <= 4) return ext.toUpperCase();
    }
    return 'PSD';
  }, [fileType, fileName]);

  if (!isOpen) return null;

  const validPercent =
    typeof progress === 'number' && !Number.isNaN(progress) && progress >= 0
      ? Math.min(100, Math.round(progress))
      : 0;
  const isIndeterminate = validPercent === 0;

  return (
    <div
      className={modalStyles.modalBackdrop}
      data-testid="file-import-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div
        ref={dialogRef}
        className={`${modalStyles.modalCard} ${styles.importCard}`}
        data-testid="file-import-loading-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.fileIconWrap} data-testid="import-file-icon">
          <DocumentBadgeIcon ext={fileExt} />
        </div>

        <h2 id="import-modal-title" className={styles.modalTitle}>
          Importing File
        </h2>

        <p className={styles.fileName} title={fileName || 'file'}>
          {fileName || 'document.psd'}
        </p>

        <div className={styles.progressRow} data-testid="import-progress-row">
          <div
            className={styles.progressTrack}
            role="progressbar"
            aria-valuenow={validPercent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className={`${styles.progressFill} ${isIndeterminate ? styles.progressFillIndeterminate : ''}`}
              style={{ width: isIndeterminate ? '40%' : `${validPercent}%` }}
            />
          </div>
          <span className={styles.progressPercentage} data-testid="import-percentage">
            {isIndeterminate ? '...' : `${validPercent}%`}
          </span>
        </div>

        <p className={styles.statusText} data-testid="import-status-text">
          {status || 'Parsing layers...'}
        </p>

        <button
          type="button"
          className={modalStyles.btnSecondary}
          onClick={onCancel}
          data-testid="import-cancel-button"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

export default FileImportLoadingModal;

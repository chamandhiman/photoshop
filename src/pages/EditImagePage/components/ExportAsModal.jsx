import { useState, useEffect, useRef } from 'react';
import { Upload, Download, AlertCircle, Loader2, ChevronDown } from 'lucide-react';
import { modalStyles, ModalHeader, ModalFooter, useModalBehavior } from './ModalSystem';
import styles from './ExportAsModal.module.css';

export function ExportAsModal({
  isOpen,
  onClose,
  onExport,
  defaultFileName = 'Untitled-1',
  width = 1080,
  height = 1080,
  isExporting = false,
  error = null,
}) {
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const [fileName, setFileName] = useState('');
  const [format, setFormat] = useState('image/png');
  const [quality, setQuality] = useState(90);

  useEffect(() => {
    if (!isOpen) return;
    const cleanName = (defaultFileName || 'Untitled-1').replace(/\.[^/.]+$/, '');
    setFileName(cleanName || 'Untitled-1');
    setFormat('image/png');
    setQuality(90);

    const t = setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 40);
    return () => clearTimeout(t);
  }, [isOpen, defaultFileName]);

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    if (isExporting) return;
    const sanitized = (fileName || 'Untitled-1').trim() || 'Untitled-1';
    onExport?.({
      fileName: sanitized,
      format,
      quality: Number(quality) || 90,
    });
  };

  useModalBehavior({
    isOpen,
    dialogRef,
    trapFocus: true,
    preventEscapeClose: true,
    onEnter: handleSubmit,
  });

  if (!isOpen) return null;

  const isLossless = format === 'image/png';

  return (
    <div
      className={modalStyles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-as-title"
      data-testid="export-as-modal"
    >
      <div
        ref={dialogRef}
        className={`${modalStyles.modalCard} ${styles.exportCard}`}
        onClick={(e) => e.stopPropagation()}
      >
        <ModalHeader
          icon={Upload}
          title="Export As"
          subtitle="Export flattened raster image"
          titleId="export-as-title"
          onClose={onClose}
          closeDisabled={isExporting}
          closeTestId="btn-close-export-as"
        />

        <form onSubmit={handleSubmit}>
          <div className={modalStyles.modalBody}>
            {error && (
              <div className={modalStyles.errorBanner} role="alert" data-testid="export-as-error">
                <AlertCircle size={15} />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="export-filename-input" className={modalStyles.fieldLabel}>
                File Name
              </label>
              <input
                id="export-filename-input"
                ref={inputRef}
                type="text"
                className={modalStyles.textInput}
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                disabled={isExporting}
                placeholder="File name"
                data-testid="input-export-filename"
              />
            </div>

            <div>
              <label htmlFor="export-format-select" className={modalStyles.fieldLabel}>
                Format
              </label>
              <div className={styles.selectWrapper}>
                <select
                  id="export-format-select"
                  className={`${modalStyles.selectInput} ${styles.selectPadded}`}
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                  disabled={isExporting}
                  data-testid="select-export-format"
                >
                  <option value="image/png">PNG (Lossless / Alpha)</option>
                  <option value="image/jpeg">JPG / JPEG</option>
                  <option value="image/webp">WEBP</option>
                </select>
                <ChevronDown size={15} className={styles.selectChevron} />
              </div>
            </div>

            <div>
              <div className={styles.qualityLabelRow}>
                <label htmlFor="export-quality-input" className={modalStyles.fieldLabel} style={{ margin: 0 }}>
                  Quality
                </label>
                {isLossless && (
                  <span className={styles.losslessBadge}>Lossless</span>
                )}
              </div>
              <div className={styles.qualityRow}>
                <input
                  id="export-quality-input"
                  type="range"
                  min="1"
                  max="100"
                  step="1"
                  className={modalStyles.rangeInput}
                  value={isLossless ? 100 : quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  disabled={isExporting || isLossless}
                  data-testid="input-export-quality"
                />
                <div className={styles.qualityDisplay} data-testid="export-quality-value">
                  {isLossless ? '100%' : `${quality}%`}
                </div>
              </div>
            </div>
          </div>

          <ModalFooter
            leftContent={
              <span data-testid="export-document-size">
                Size: {width} × {height} px
              </span>
            }
          >
            <button
              type="button"
              className={modalStyles.btnSecondary}
              onClick={onClose}
              disabled={isExporting}
              data-testid="btn-cancel-export"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={modalStyles.btnPrimary}
              disabled={isExporting || !fileName.trim()}
              data-testid="btn-confirm-export"
            >
              {isExporting ? (
                <>
                  <Loader2 size={14} className={styles.spinnerIcon} />
                  <span>Exporting...</span>
                </>
              ) : (
                <>
                  <Download size={14} />
                  <span>Export</span>
                </>
              )}
            </button>
          </ModalFooter>
        </form>
      </div>
    </div>
  );
}

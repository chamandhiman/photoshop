import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Upload,
  Download,
  AlertCircle,
  Loader2,
  ChevronDown,
  Minus,
  Plus,
  Grid2x2,
} from 'lucide-react';
import { modalStyles, ModalHeader, useModalBehavior } from './ModalSystem';
import styles from './ExportAsModal.module.css';

const ZOOM_STEPS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3];

export function formatEstimatedFileSize(bytes) {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return null;
  if (bytes < 1024) return `~${bytes} B`;
  if (bytes < 1024 * 1024) return `~${Math.round(bytes / 1024)} KB`;
  return `~${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ExportAsModal({
  isOpen,
  onClose,
  onExport,
  onGeneratePreview = null,
  defaultFileName = 'Untitled Document',
  width = 1080,
  height = 1080,
  isExporting = false,
  error = null,
}) {
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const previewObjectUrlRef = useRef(null);
  const previewReqIdRef = useRef(0);

  const [fileName, setFileName] = useState('');
  const [format, setFormat] = useState('image/png');
  const [quality, setQuality] = useState(90);

  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewSizeBytes, setPreviewSizeBytes] = useState(null);
  const [previewDims, setPreviewDims] = useState({ width, height });
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState(null);
  const [zoomMode, setZoomMode] = useState('fit');
  const [showCheckerboard, setShowCheckerboard] = useState(true);

  const revokePreviewUrl = useCallback(() => {
    if (previewObjectUrlRef.current) {
      URL.revokeObjectURL(previewObjectUrlRef.current);
      previewObjectUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      revokePreviewUrl();
      setPreviewUrl(null);
      setPreviewSizeBytes(null);
      setPreviewError(null);
      setIsPreviewLoading(false);
      return;
    }
    const cleanName = (defaultFileName || 'Untitled Document').replace(/\.[^/.]+$/, '');
    setFileName(cleanName || 'Untitled Document');
    setFormat('image/png');
    setQuality(90);
    setZoomMode('fit');
    setShowCheckerboard(true);
    setPreviewDims({ width, height });

    const t = setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 40);
    return () => clearTimeout(t);
  }, [isOpen, defaultFileName, width, height, revokePreviewUrl]);

  useEffect(() => () => revokePreviewUrl(), [revokePreviewUrl]);

  useEffect(() => {
    if (!isOpen || typeof onGeneratePreview !== 'function') return;

    const reqId = ++previewReqIdRef.current;
    const isLossless = format === 'image/png';
    const delayMs = isLossless ? 0 : 110;

    setIsPreviewLoading(true);
    setPreviewError(null);

    const timer = setTimeout(async () => {
      try {
        const result = await onGeneratePreview({
          format,
          quality: isLossless ? 100 : Number(quality) || 90,
        });
        if (previewReqIdRef.current !== reqId) return;
        if (!result || !result.blob) {
          setPreviewError('Unable to generate preview.');
          setPreviewSizeBytes(null);
          setIsPreviewLoading(false);
          return;
        }
        const nextUrl = URL.createObjectURL(result.blob);
        revokePreviewUrl();
        previewObjectUrlRef.current = nextUrl;
        setPreviewUrl(nextUrl);
        setPreviewSizeBytes(result.blob.size);
        setPreviewDims({
          width: result.width || width,
          height: result.height || height,
        });
        setIsPreviewLoading(false);
      } catch (err) {
        if (previewReqIdRef.current !== reqId) return;
        setPreviewError(err?.message || 'Preview generation failed.');
        setPreviewSizeBytes(null);
        setIsPreviewLoading(false);
      }
    }, delayMs);

    return () => clearTimeout(timer);
  }, [isOpen, format, quality, onGeneratePreview, width, height, revokePreviewUrl]);

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    if (isExporting) return;
    const sanitized = (fileName || 'Untitled Document').trim() || 'Untitled Document';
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
  const supportsAlpha = format !== 'image/jpeg';
  const useChecker = supportsAlpha && showCheckerboard;
  const estimatedSizeLabel = formatEstimatedFileSize(previewSizeBytes);

  const handleZoomOut = () => {
    setZoomMode((prev) => {
      if (prev === 'fit') return 0.75;
      const idx = ZOOM_STEPS.findIndex((s) => s >= prev);
      if (idx <= 0) return ZOOM_STEPS[0];
      return ZOOM_STEPS[idx - 1];
    });
  };

  const handleZoomIn = () => {
    setZoomMode((prev) => {
      if (prev === 'fit') return 1;
      const idx = ZOOM_STEPS.findIndex((s) => s > prev);
      if (idx === -1) return ZOOM_STEPS[ZOOM_STEPS.length - 1];
      return ZOOM_STEPS[idx];
    });
  };

  const handleZoomFit = () => {
    setZoomMode('fit');
  };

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

        <form className={styles.exportForm} onSubmit={handleSubmit}>
          <div className={styles.exportSplitBody}>
            {/* Left Side: Live Image Preview */}
            <section className={styles.previewPane} aria-label="Export preview">
              <div className={styles.previewHeader}>
                <span className={styles.previewTitle}>Preview</span>
                <span className={styles.previewDimsBadge} data-testid="export-preview-dims">
                  {previewDims.width} × {previewDims.height} px
                </span>
              </div>

              <div
                className={`${styles.previewViewport} ${useChecker ? styles.previewCheckerboard : styles.previewSolidBg}`}
                data-testid="export-preview-viewport"
              >
                {previewUrl && !previewError ? (
                  <img
                    src={previewUrl}
                    alt={`Export preview of ${fileName || 'document'}`}
                    className={zoomMode === 'fit' ? styles.previewImgFit : styles.previewImgZoomed}
                    style={
                      zoomMode === 'fit'
                        ? undefined
                        : {
                            width: `${Math.max(1, Math.round(previewDims.width * zoomMode))}px`,
                            height: `${Math.max(1, Math.round(previewDims.height * zoomMode))}px`,
                          }
                    }
                    draggable={false}
                    data-testid="export-preview-image"
                  />
                ) : !isPreviewLoading && previewError ? (
                  <div className={styles.previewFallback} role="status">
                    <AlertCircle size={18} />
                    <span>{previewError}</span>
                  </div>
                ) : !isPreviewLoading ? (
                  <div className={styles.previewFallback} role="status">
                    <span>Preview unavailable</span>
                  </div>
                ) : null}

                {isPreviewLoading && (
                  <div className={styles.previewLoadingOverlay} aria-live="polite" data-testid="export-preview-loading">
                    <Loader2 size={20} className={styles.spinnerIcon} />
                    <span>Rendering preview...</span>
                  </div>
                )}
              </div>

              <div className={styles.previewToolbar}>
                <div className={styles.zoomControlGroup} role="group" aria-label="Preview zoom controls">
                  <button
                    type="button"
                    className={styles.zoomBtn}
                    onClick={handleZoomOut}
                    title="Zoom Out"
                    aria-label="Zoom Out"
                    data-testid="btn-preview-zoom-out"
                  >
                    <Minus size={14} />
                  </button>
                  <button
                    type="button"
                    className={`${styles.zoomFitBtn} ${zoomMode === 'fit' ? styles.zoomFitBtnActive : ''}`}
                    onClick={handleZoomFit}
                    title="Fit to Preview"
                    aria-label="Fit preview"
                    data-testid="btn-preview-zoom-fit"
                  >
                    {zoomMode === 'fit' ? 'Fit' : `${Math.round(zoomMode * 100)}%`}
                  </button>
                  <button
                    type="button"
                    className={styles.zoomBtn}
                    onClick={handleZoomIn}
                    title="Zoom In"
                    aria-label="Zoom In"
                    data-testid="btn-preview-zoom-in"
                  >
                    <Plus size={14} />
                  </button>
                </div>

                {supportsAlpha && (
                  <button
                    type="button"
                    className={`${styles.checkerToggleBtn} ${showCheckerboard ? styles.checkerToggleBtnActive : ''}`}
                    onClick={() => setShowCheckerboard((prev) => !prev)}
                    title="Toggle Transparency Checkerboard"
                    aria-label="Toggle transparency checkerboard"
                    aria-pressed={showCheckerboard}
                    data-testid="btn-preview-checkerboard"
                  >
                    <Grid2x2 size={14} />
                  </button>
                )}
              </div>
            </section>

            {/* Right Side: Export Settings */}
            <section className={styles.settingsPane} aria-label="Export settings">
              <div className={styles.settingsFields}>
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
                    placeholder="Untitled Document"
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
                    <label
                      htmlFor="export-quality-input"
                      className={modalStyles.fieldLabel}
                      style={{ margin: 0 }}
                    >
                      Quality
                    </label>
                    {isLossless && <span className={styles.losslessBadge}>Lossless</span>}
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

              <div className={styles.settingsBottom}>
                <div className={styles.metaSummaryRow} data-testid="export-document-size">
                  <span>
                    Size: {previewDims.width} × {previewDims.height} px
                  </span>
                  <span className={styles.metaDivider} aria-hidden="true">
                    |
                  </span>
                  <span data-testid="export-estimated-size">
                    {isPreviewLoading
                      ? 'Calculating...'
                      : estimatedSizeLabel || 'Size N/A'}
                  </span>
                </div>

                <div className={styles.actionsRow}>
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
                </div>
              </div>
            </section>
          </div>
        </form>
      </div>
    </div>
  );
}

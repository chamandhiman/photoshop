import { useState, useEffect, useRef } from 'react';
import { Files, Save, AlertCircle, Loader2, FolderOpen, Info } from 'lucide-react';
import { modalStyles, ModalHeader, ModalFooter, useModalBehavior } from './ModalSystem';
import styles from './SaveProjectModal.module.css';

const SAVE_FORMAT_OPTIONS = [
  { id: 'psd', ext: '.psd', label: 'Photoshop Project (.psd) — Editable Layers', mime: 'image/vnd.adobe.photoshop' },
  { id: 'png', ext: '.png', label: 'PNG Image (.png) — Transparent', mime: 'image/png' },
  { id: 'jpg', ext: '.jpg', label: 'JPEG Image (.jpg) — Compressed', mime: 'image/jpeg' },
  { id: 'webp', ext: '.webp', label: 'WebP Image (.webp) — Modern Web', mime: 'image/webp' },
];

export function SaveProjectModal({
  isOpen,
  onClose,
  onSave,
  defaultFileName = 'Untitled-1.psd',
  defaultFormat = 'psd',
  documentStats = null,
  isSaving = false,
  error = null,
}) {
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const [fileName, setFileName] = useState('');
  const [format, setFormat] = useState(defaultFormat || 'psd');
  const [pickedHandle, setPickedHandle] = useState(null);
  const supportsFilePicker =
    typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function';

  useEffect(() => {
    if (!isOpen) return;
    const fmt = SAVE_FORMAT_OPTIONS.find((f) => f.id === (defaultFormat || 'psd')) || SAVE_FORMAT_OPTIONS[0];
    setFormat(fmt.id);
    setPickedHandle(null);

    let initialName = defaultFileName || `Untitled-1${fmt.ext}`;
    const base = initialName.replace(/\.[^/.]+$/, '') || 'Untitled-1';
    initialName = `${base}${fmt.ext}`;
    setFileName(initialName);

    const t = setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        const dotIdx = initialName.lastIndexOf('.');
        if (dotIdx > 0) {
          inputRef.current.setSelectionRange(0, dotIdx);
        } else {
          inputRef.current.select();
        }
      }
    }, 40);
    return () => clearTimeout(t);
  }, [isOpen, defaultFileName, defaultFormat]);

  const activeFormatObj =
    SAVE_FORMAT_OPTIONS.find((f) => f.id === format) || SAVE_FORMAT_OPTIONS[0];

  const handleFormatChange = (nextFmt) => {
    const fmtObj = SAVE_FORMAT_OPTIONS.find((f) => f.id === nextFmt) || SAVE_FORMAT_OPTIONS[0];
    setFormat(fmtObj.id);
    setPickedHandle(null);
    const base = (fileName || 'Untitled-1').trim().replace(/\.[^/.]+$/, '') || 'Untitled-1';
    setFileName(`${base}${fmtObj.ext}`);
  };

  const handleBrowseLocation = async () => {
    if (!supportsFilePicker || isSaving) return;
    const base = (fileName || 'Untitled-1').trim().replace(/\.[^/.]+$/, '') || 'Untitled-1';
    const suggestedName = `${base}${activeFormatObj.ext}`;
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName,
        types: [
          {
            description: activeFormatObj.label,
            accept: { [activeFormatObj.mime]: [activeFormatObj.ext] },
          },
        ],
      });
      setPickedHandle(handle);
      if (handle?.name) {
        setFileName(handle.name);
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        console.warn('[Browse Save Location Error]:', err);
      }
    }
  };

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    if (isSaving) return;
    let sanitized = (fileName || `Untitled-1${activeFormatObj.ext}`).trim();
    if (!sanitized) sanitized = `Untitled-1${activeFormatObj.ext}`;
    if (!sanitized.toLowerCase().endsWith(activeFormatObj.ext)) {
      sanitized = `${sanitized.replace(/\.[^/.]+$/, '')}${activeFormatObj.ext}`;
    }
    onSave?.({ fileName: sanitized, format: activeFormatObj.id, fileHandle: pickedHandle });
  };

  useModalBehavior({
    isOpen,
    dialogRef,
    trapFocus: true,
    preventEscapeClose: true,
    onEnter: handleSubmit,
  });

  if (!isOpen) return null;

  return (
    <div
      className={modalStyles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-project-title"
      data-testid="save-project-modal"
    >
      <div
        ref={dialogRef}
        className={`${modalStyles.modalCard} ${styles.saveCard}`}
        onClick={(e) => e.stopPropagation()}
      >
        <ModalHeader
          icon={Files}
          title="Save Document"
          subtitle="Choose file name, format, and save location"
          titleId="save-project-title"
          onClose={onClose}
          closeDisabled={isSaving}
          closeTestId="btn-cancel-save-project"
        />

        <form onSubmit={handleSubmit}>
          <div className={modalStyles.modalBody}>
            {error && (
              <div className={modalStyles.errorBanner} role="alert" data-testid="save-project-error">
                <AlertCircle size={15} />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="psd-filename-input" className={modalStyles.fieldLabel}>
                File Name
              </label>
              <div className={modalStyles.inputWithSuffix}>
                <input
                  id="psd-filename-input"
                  ref={inputRef}
                  type="text"
                  className={`${modalStyles.textInput} ${styles.filenameInput}`}
                  value={fileName}
                  onChange={(e) => {
                    setFileName(e.target.value);
                    if (pickedHandle) setPickedHandle(null);
                  }}
                  disabled={isSaving}
                  placeholder={`MyProject${activeFormatObj.ext}`}
                  data-testid="input-project-filename"
                />
                <span className={styles.extBadge}>{activeFormatObj.ext.toUpperCase()}</span>
              </div>
            </div>

            <div>
              <label htmlFor="save-format-select" className={modalStyles.fieldLabel}>
                File Format
              </label>
              <select
                id="save-format-select"
                className={modalStyles.textInput}
                value={format}
                onChange={(e) => handleFormatChange(e.target.value)}
                disabled={isSaving}
                data-testid="select-save-format"
              >
                {SAVE_FORMAT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className={styles.hintText}>
                {format === 'psd'
                  ? 'Preserves all editable vector text, shapes, masks, and layer styles'
                  : 'Saves a flattened raster image at full document resolution'}
              </p>
            </div>

            <div>
              <label className={modalStyles.fieldLabel}>Save Location</label>
              <div className={styles.locationRow}>
                <div className={styles.locationValue} title={pickedHandle?.name || ''}>
                  {pickedHandle
                    ? `Selected: ${pickedHandle.name}`
                    : supportsFilePicker
                      ? 'Choose folder via Browse or when clicking Save'
                      : 'Browser Downloads folder (copy)'}
                </div>
                {supportsFilePicker && (
                  <button
                    type="button"
                    className={modalStyles.btnSecondary}
                    onClick={handleBrowseLocation}
                    disabled={isSaving}
                    data-testid="btn-browse-save-location"
                  >
                    <FolderOpen size={14} />
                    <span>Browse...</span>
                  </button>
                )}
              </div>
              {!supportsFilePicker && (
                <div className={styles.fallbackNotice} data-testid="save-fallback-notice">
                  <Info size={14} />
                  <span>
                    Direct file-system saving is unavailable in this browser. Saving will download a copy instead of overwriting an existing local file.
                  </span>
                </div>
              )}
            </div>

            {documentStats && (
              <div className={styles.statsBar}>
                <span>{documentStats.width} × {documentStats.height} px</span>
                <span>{documentStats.layersCount} layer(s)</span>
              </div>
            )}
          </div>

          <ModalFooter>
            <button
              type="button"
              className={modalStyles.btnSecondary}
              onClick={onClose}
              disabled={isSaving}
              data-testid="btn-cancel-save-project-footer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={modalStyles.btnPrimary}
              disabled={isSaving || !fileName.trim()}
              data-testid="btn-confirm-save-project"
            >
              {isSaving ? (
                <>
                  <Loader2 size={14} className={styles.spinnerIcon} />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save size={14} />
                  <span>Save</span>
                </>
              )}
            </button>
          </ModalFooter>
        </form>
      </div>
    </div>
  );
}

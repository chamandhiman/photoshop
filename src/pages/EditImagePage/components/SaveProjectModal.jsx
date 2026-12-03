import { useState, useEffect, useRef } from 'react';
import { Files, Save, AlertCircle, Loader2 } from 'lucide-react';
import { modalStyles, ModalHeader, ModalFooter, useModalBehavior } from './ModalSystem';
import styles from './SaveProjectModal.module.css';

export function SaveProjectModal({
  isOpen,
  onClose,
  onSave,
  defaultFileName = 'Untitled-1.psd',
  documentStats = null,
  isSaving = false,
  error = null,
}) {
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const [fileName, setFileName] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let initialName = defaultFileName || 'Untitled-1.psd';
    if (!initialName.toLowerCase().endsWith('.psd')) {
      initialName = `${initialName.replace(/\.[^/.]+$/, '')}.psd`;
    }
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
  }, [isOpen, defaultFileName]);

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    if (isSaving) return;
    let sanitized = (fileName || 'Untitled-1.psd').trim();
    if (!sanitized) sanitized = 'Untitled-1.psd';
    if (!sanitized.toLowerCase().endsWith('.psd')) {
      sanitized = `${sanitized}.psd`;
    }
    onSave?.(sanitized);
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
          title="Save Project As"
          subtitle="Save editable layered Photoshop (.psd) document"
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
                  onChange={(e) => setFileName(e.target.value)}
                  disabled={isSaving}
                  placeholder="MyProject.psd"
                  data-testid="input-project-filename"
                />
                <span className={styles.extBadge}>.PSD</span>
              </div>
              <p className={styles.hintText}>
                Preserves all vector text, shapes, masks, and layer styles
              </p>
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
                  <span>Saving PSD...</span>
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

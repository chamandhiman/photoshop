import { useRef } from 'react';
import { FileWarning, Save, Trash2 } from 'lucide-react';
import { modalStyles, ModalHeader, ModalFooter, useModalBehavior } from './ModalSystem';
import styles from './UnsavedChangesModal.module.css';

export function UnsavedChangesModal({
  isOpen,
  documentName,
  filename,
  onSaveAndClose,
  onDiscardAndClose,
  onCancel,
}) {
  const dialogRef = useRef(null);
  const displayName = documentName || filename || 'Document';

  useModalBehavior({
    isOpen,
    dialogRef,
    trapFocus: true,
    preventEscapeClose: true,
    onEnter: onSaveAndClose,
  });

  if (!isOpen) return null;

  return (
    <div
      className={modalStyles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="unsaved-modal-title"
      data-testid="unsaved-changes-modal"
    >
      <div
        ref={dialogRef}
        className={`${modalStyles.modalCard} ${styles.unsavedCard}`}
        onClick={(e) => e.stopPropagation()}
      >
        <ModalHeader
          icon={FileWarning}
          title="Save changes before closing?"
          subtitle={`Document "${displayName}" has unsaved modifications`}
          titleId="unsaved-modal-title"
          onClose={onCancel}
          closeTestId="btn-cancel-unsaved-close"
        />

        <div className={modalStyles.modalBody}>
          <div className={styles.warningBox}>
            <p className={styles.bodyText}>
              If you close <strong className={styles.docName}>&ldquo;{displayName}&rdquo;</strong> without saving, any unsaved edits, layer changes, and adjustments will be lost permanently.
            </p>
          </div>
        </div>

        <ModalFooter
          leftContent={
            <button
              type="button"
              className={modalStyles.btnSecondary}
              onClick={onCancel}
              data-testid="btn-unsaved-cancel"
            >
              Cancel
            </button>
          }
        >
          <button
            type="button"
            className={modalStyles.btnDanger}
            onClick={onDiscardAndClose}
            data-testid="btn-unsaved-discard"
          >
            <Trash2 size={14} />
            <span>Don&apos;t Save</span>
          </button>
          <button
            type="button"
            className={modalStyles.btnPrimary}
            onClick={onSaveAndClose}
            data-testid="btn-unsaved-save"
          >
            <Save size={14} />
            <span>Save &amp; Close</span>
          </button>
        </ModalFooter>
      </div>
    </div>
  );
}

export default UnsavedChangesModal;

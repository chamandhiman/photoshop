import { useState, useEffect, useMemo, useRef } from 'react';
import { CopyPlus, Check } from 'lucide-react';
import { modalStyles, ModalHeader, ModalFooter, useModalBehavior } from './ModalSystem';
import styles from './DuplicateIntoModal.module.css';

export function DuplicateIntoModal({
  isOpen,
  layer,
  documents = [],
  activeDocumentId,
  onClose,
  onConfirm,
}) {
  const dialogRef = useRef(null);

  const uniqueDocs = useMemo(() => {
    const seen = new Set();
    return (documents || []).filter((d) => {
      if (!d || !d.id || seen.has(d.id)) return false;
      seen.add(d.id);
      return true;
    });
  }, [documents]);

  const defaultDestination = useMemo(() => {
    const other = uniqueDocs.find((d) => d.id !== activeDocumentId);
    return other ? other.id : activeDocumentId || '__new__';
  }, [uniqueDocs, activeDocumentId]);

  const [destinationDocId, setDestinationDocId] = useState(defaultDestination);
  const [layerName, setLayerName] = useState(layer?.name || 'Layer');
  const [newDocName, setNewDocName] = useState('Untitled-2.png');
  const [selectedArtboardId, setSelectedArtboardId] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setDestinationDocId(defaultDestination);
    setLayerName(layer?.name || 'Layer');
    setNewDocName(`${layer?.name ? layer.name.replace(/[^\w\-. ]+/g, '') : 'Untitled'}.png`);
    setSelectedArtboardId('');
    setErrorMsg('');
  }, [isOpen, layer, defaultDestination]);

  const selectedDestDoc = useMemo(
    () => uniqueDocs.find((d) => d.id === destinationDocId) || null,
    [uniqueDocs, destinationDocId]
  );

  const availableArtboards = useMemo(
    () => (Array.isArray(selectedDestDoc?.artboards) ? selectedDestDoc.artboards : []),
    [selectedDestDoc]
  );

  useModalBehavior({
    isOpen: Boolean(isOpen && layer),
    dialogRef,
    trapFocus: true,
    preventEscapeClose: false,
    onEscape: onClose,
  });

  if (!isOpen || !layer) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const result = onConfirm?.({
      layer,
      destinationDocId,
      newDocName: newDocName.trim() || 'Untitled.png',
      layerName: layerName.trim() || layer.name || 'Layer',
      artboardId: selectedArtboardId || null,
    });
    if (result && result.error) {
      setErrorMsg(result.error);
      return;
    }
    onClose?.();
  };

  return (
    <div
      className={modalStyles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="duplicate-into-title"
      data-testid="duplicate-into-modal"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        ref={dialogRef}
        className={`${modalStyles.modalCard} ${styles.duplicateCard}`}
        onClick={(e) => e.stopPropagation()}
      >
        <ModalHeader
          icon={CopyPlus}
          title="Duplicate Into..."
          subtitle={`Source: ${layer.name || 'Layer'}`}
          titleId="duplicate-into-title"
          onClose={onClose}
          closeTestId="duplicate-into-close-btn"
        />

        <form onSubmit={handleSubmit}>
          <div className={modalStyles.modalBody}>
            <div className={styles.formRow}>
              <label htmlFor="dup-dest-select" className={styles.fieldLabel}>
                Destination
              </label>
              <select
                id="dup-dest-select"
                className={modalStyles.selectInput}
                value={destinationDocId}
                onChange={(e) => {
                  setDestinationDocId(e.target.value);
                  setSelectedArtboardId('');
                  setErrorMsg('');
                }}
                data-testid="duplicate-into-destination-select"
              >
                {uniqueDocs.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name}
                    {doc.id === activeDocumentId ? ' (Current)' : ''}
                  </option>
                ))}
                <option value="__new__">New Document...</option>
              </select>
            </div>

            {destinationDocId === '__new__' && (
              <div className={styles.formRow}>
                <label htmlFor="dup-new-doc-name" className={styles.fieldLabel}>
                  Doc Name
                </label>
                <input
                  id="dup-new-doc-name"
                  type="text"
                  className={modalStyles.textInput}
                  value={newDocName}
                  onChange={(e) => setNewDocName(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder="Untitled.png"
                  data-testid="duplicate-into-new-doc-name"
                />
              </div>
            )}

            {availableArtboards.length > 0 && (
              <div className={styles.formRow}>
                <label htmlFor="dup-artboard-select" className={styles.fieldLabel}>
                  Artboard
                </label>
                <select
                  id="dup-artboard-select"
                  className={modalStyles.selectInput}
                  value={selectedArtboardId}
                  onChange={(e) => setSelectedArtboardId(e.target.value)}
                  data-testid="duplicate-into-artboard-select"
                >
                  <option value="">Default Canvas</option>
                  {availableArtboards.map((ab) => (
                    <option key={ab.id} value={ab.id}>
                      {ab.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className={styles.formRow}>
              <label htmlFor="dup-layer-name" className={styles.fieldLabel}>
                Layer Name
              </label>
              <input
                id="dup-layer-name"
                type="text"
                className={modalStyles.textInput}
                value={layerName}
                onChange={(e) => setLayerName(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder={layer.name || 'Layer'}
                autoFocus
                data-testid="duplicate-into-layer-name"
              />
            </div>

            {errorMsg && (
              <div className={modalStyles.errorBanner} data-testid="duplicate-into-error">
                {errorMsg}
              </div>
            )}
          </div>

          <ModalFooter>
            <button
              type="button"
              className={modalStyles.btnSecondary}
              onClick={onClose}
              data-testid="duplicate-into-cancel-btn"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={modalStyles.btnPrimary}
              data-testid="duplicate-into-confirm-btn"
            >
              <Check size={14} />
              <span>Duplicate</span>
            </button>
          </ModalFooter>
        </form>
      </div>
    </div>
  );
}

export default DuplicateIntoModal;

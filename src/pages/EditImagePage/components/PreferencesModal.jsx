import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Type, AlignLeft, Settings, RotateCcw } from 'lucide-react';
import {
  modalStyles,
  ModalHeader,
  useDraggableModal,
  useModalBehavior,
} from './ModalSystem';
import {
  DEFAULT_TYPE_TOOL_PREFS,
  loadTypeToolPreferences,
  saveTypeToolPreferences,
  resetTypeToolPreferences,
} from '../utils/typeToolPreferences';
import styles from './PreferencesModal.module.css';

export function PreferencesModal({
  isOpen,
  initialSection = 'type-tool',
  onClose,
  onSavePreferences,
}) {
  const [activeSection, setActiveSection] = useState(initialSection);
  const [pointText, setPointText] = useState(DEFAULT_TYPE_TOOL_PREFS.pointTextDefault);
  const [paragraphText, setParagraphText] = useState(DEFAULT_TYPE_TOOL_PREFS.paragraphTextDefault);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setActiveSection(initialSection || 'type-tool');
    const loaded = loadTypeToolPreferences();
    setPointText(loaded.pointTextDefault);
    setParagraphText(loaded.paragraphTextDefault);
    setErrorMsg('');
  }, [isOpen, initialSection]);

  const { modalRef, position, dragHandleProps } = useDraggableModal({
    isOpen,
    defaultWidth: 560,
    defaultHeight: 460,
    persistKey: 'preferences-modal',
  });

  useModalBehavior({ isOpen, onClose, modalRef });

  if (!isOpen) return null;

  const handleSave = () => {
    const res = saveTypeToolPreferences({
      pointTextDefault: pointText,
      paragraphTextDefault: paragraphText,
    });
    if (!res.ok) {
      setErrorMsg(res.error || 'Please enter valid default text values.');
      return;
    }
    setErrorMsg('');
    onSavePreferences?.(res.preferences);
    onClose?.();
  };

  const handleReset = () => {
    const defaults = resetTypeToolPreferences();
    setPointText(defaults.pointTextDefault);
    setParagraphText(defaults.paragraphTextDefault);
    setErrorMsg('');
    onSavePreferences?.(defaults);
  };

  const modalTree = (
    <div
      className={modalStyles.modalBackdrop}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      data-testid="preferences-modal-backdrop"
    >
      <div
        ref={modalRef}
        className={`${modalStyles.modalCard} ${styles.prefsModal}`}
        role="dialog"
        aria-modal="true"
        aria-label="Preferences"
        data-testid="preferences-modal"
        style={
          position
            ? {
                position: 'fixed',
                left: `${position.x}px`,
                top: `${position.y}px`,
                transform: 'none',
              }
            : undefined
        }
        onMouseDown={(e) => e.stopPropagation()}
      >
        <ModalHeader
          icon={Settings}
          title="Preferences"
          onClose={onClose}
          dragHandleProps={dragHandleProps}
        />

        <div className={styles.body}>
          <nav className={styles.sidebar} aria-label="Preference Categories">
            <button
              type="button"
              className={`${styles.navItem} ${activeSection === 'type-tool' ? styles.navItemActive : ''}`}
              onClick={() => setActiveSection('type-tool')}
              data-testid="pref-nav-type-tool"
            >
              <Type size={15} aria-hidden="true" />
              <span>Type Tool</span>
            </button>
          </nav>

          <div className={styles.content}>
            {activeSection === 'type-tool' && (
              <div className={styles.section}>
                <div className={styles.sectionHeader}>
                  <h3 className={styles.sectionTitle}>Type Tool Defaults</h3>
                  <p className={styles.sectionSubtitle}>
                    Configure default text inserted when creating Point Text or Paragraph Text.
                  </p>
                </div>

                <div className={styles.card}>
                  <div className={styles.cardHeader}>
                    <Type size={15} className={styles.cardIcon} aria-hidden="true" />
                    <div>
                      <label htmlFor="pref-point-text" className={styles.cardLabel}>
                        Default Text – Point Text
                      </label>
                      <p className={styles.cardDesc}>
                        Inserted automatically when clicking once with the Type tool.
                      </p>
                    </div>
                  </div>
                  <textarea
                    id="pref-point-text"
                    rows={2}
                    className={styles.textarea}
                    value={pointText}
                    onChange={(e) => {
                      setPointText(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="Lorem ipsum"
                    data-testid="pref-point-text-input"
                  />
                </div>

                <div className={styles.card}>
                  <div className={styles.cardHeader}>
                    <AlignLeft size={15} className={styles.cardIcon} aria-hidden="true" />
                    <div>
                      <label htmlFor="pref-paragraph-text" className={styles.cardLabel}>
                        Default Text – Paragraph Text
                      </label>
                      <p className={styles.cardDesc}>
                        Inserted automatically when dragging to create a paragraph text box.
                      </p>
                    </div>
                  </div>
                  <textarea
                    id="pref-paragraph-text"
                    rows={4}
                    className={styles.textarea}
                    value={paragraphText}
                    onChange={(e) => {
                      setParagraphText(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="Lorem ipsum dolor sit amet..."
                    data-testid="pref-paragraph-text-input"
                  />
                </div>

                {errorMsg && (
                  <p className={styles.errorText} role="alert" data-testid="pref-validation-error">
                    {errorMsg}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <div className={styles.footer}>
          <button
            type="button"
            className={styles.resetBtn}
            onClick={handleReset}
            data-testid="pref-reset-btn"
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>Reset to Default</span>
          </button>
          <div className={styles.footerRight}>
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={onClose}
              data-testid="pref-cancel-btn"
            >
              Cancel
            </button>
            <button
              type="button"
              className={styles.saveBtn}
              onClick={handleSave}
              data-testid="pref-save-btn"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' && document.body
    ? createPortal(modalTree, document.body)
    : modalTree;
}

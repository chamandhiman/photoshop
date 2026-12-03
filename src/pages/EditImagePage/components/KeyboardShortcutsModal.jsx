import { useState, useMemo, useRef } from 'react';
import { Keyboard, Search, X } from 'lucide-react';
import { modalStyles, ModalHeader, ModalFooter, useModalBehavior } from './ModalSystem';
import styles from './KeyboardShortcutsModal.module.css';

const SHORTCUT_SECTIONS = [
  {
    id: 'tools',
    title: 'Tools',
    shortcuts: [
      { desc: 'Move Tool', keys: ['V'] },
      { desc: 'Marquee Tool', keys: ['M'] },
      { desc: 'Lasso Tool', keys: ['L'] },
      { desc: 'Magic Wand', keys: ['W'] },
      { desc: 'Crop Tool', keys: ['C'] },
      { desc: 'Eyedropper', keys: ['I'] },
      { desc: 'Patch Tool', keys: ['J'] },
      { desc: 'Brush Tool', keys: ['B'] },
      { desc: 'Eraser Tool', keys: ['E'] },
      { desc: 'Gradient Tool', keys: ['G'] },
      { desc: 'Pen Tool', keys: ['P'] },
      { desc: 'Shape Tools', keys: ['U'] },
      { desc: 'Text Tool', keys: ['T'] },
      { desc: 'Hand / Pan Tool', keys: ['H'] },
      { desc: 'Zoom Tool', keys: ['Z'] },
    ],
  },
  {
    id: 'canvas',
    title: 'Canvas & Navigation',
    shortcuts: [
      { desc: 'Fit on Screen', keys: ['Ctrl', '0'] },
      { desc: '100% Zoom', keys: ['Ctrl', '1'] },
      { desc: 'Pan Canvas (Hold)', keys: ['Space'] },
      { desc: 'Next Document', keys: ['Ctrl', 'Tab'] },
      { desc: 'Previous Document', keys: ['Ctrl', 'Shift', 'Tab'] },
      { desc: 'Close Document', keys: ['Ctrl', 'W'] },
    ],
  },
  {
    id: 'editing',
    title: 'Canvas & Editing',
    shortcuts: [
      { desc: 'Undo / Redo', keys: ['Ctrl', 'Z'], orKeys: ['Ctrl', 'Y'] },
      { desc: 'Free Transform', keys: ['Ctrl', 'T'] },
      { desc: 'Select All', keys: ['Ctrl', 'A'] },
      { desc: 'Select All Layers', keys: ['Ctrl', 'Alt', 'A'] },
      { desc: 'Deselect', keys: ['Ctrl', 'D'] },
      { desc: 'Invert Selection', keys: ['Ctrl', 'Shift', 'I'] },
      { desc: 'Duplicate Layer / Object', keys: ['Ctrl', 'J'], orKeys: ['Ctrl', 'D'] },
      { desc: 'Delete Layer / Selection', keys: ['Del'] },
      { desc: 'Copy / Paste', keys: ['Ctrl', 'C'], orKeys: ['Ctrl', 'V'] },
      { desc: 'Cut Layer', keys: ['Ctrl', 'X'] },
      { desc: 'Swap Colors', keys: ['X'] },
      { desc: 'Default Colors', keys: ['D'] },
      { desc: 'Fill Foreground Color', keys: ['Alt', 'Del'], orKeys: ['Alt', 'Backspace'] },
      { desc: 'Fill Background Color', keys: ['Ctrl', 'Del'], orKeys: ['Ctrl', 'Backspace'] },
    ],
  },
  {
    id: 'layers',
    title: 'Layers & Arrangement',
    shortcuts: [
      { desc: 'Group Layers', keys: ['Ctrl', 'G'] },
      { desc: 'Ungroup Layers', keys: ['Ctrl', 'Shift', 'G'] },
      { desc: 'Move Layer Up', keys: ['{'] },
      { desc: 'Move Layer Down', keys: ['}'] },
      { desc: 'Clipping Mask', keys: ['Ctrl', 'Alt', 'G'] },
      { desc: 'Bring to Front', keys: ['Ctrl', 'Shift', ']'] },
      { desc: 'Send to Back', keys: ['Ctrl', 'Shift', '['] },
      { desc: 'Set Layer Opacity', keys: ['1 - 0'] },
    ],
  },
  {
    id: 'file',
    title: 'File & Project',
    shortcuts: [
      { desc: 'New Project', keys: ['Ctrl', 'N'] },
      { desc: 'Open Image / File', keys: ['Ctrl', 'O'] },
      { desc: 'Save Project (.psd)', keys: ['Ctrl', 'S'] },
      { desc: 'Save Project As', keys: ['Ctrl', 'Shift', 'S'] },
      { desc: 'Export As', keys: ['Ctrl', 'Alt', 'Shift', 'S'] },
    ],
  },
];

function KeyCombo({ keys }) {
  return (
    <span className={styles.keyCombo}>
      {keys.map((k, idx) => (
        <span key={idx} className={styles.keyWrapper}>
          <kbd className={styles.kbd}>{k}</kbd>
          {idx < keys.length - 1 && <span className={styles.keyPlus}>+</span>}
        </span>
      ))}
    </span>
  );
}

export function KeyboardShortcutsModal({ isOpen, onClose }) {
  const dialogRef = useRef(null);
  const [filterText, setFilterText] = useState('');

  useModalBehavior({
    isOpen,
    dialogRef,
    trapFocus: true,
    preventEscapeClose: true,
  });

  const filteredSections = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return SHORTCUT_SECTIONS;
    return SHORTCUT_SECTIONS.map((sec) => ({
      ...sec,
      shortcuts: sec.shortcuts.filter(
        (s) =>
          s.desc.toLowerCase().includes(q) ||
          s.keys.join('+').toLowerCase().includes(q) ||
          (s.orKeys && s.orKeys.join('+').toLowerCase().includes(q))
      ),
    })).filter((sec) => sec.shortcuts.length > 0);
  }, [filterText]);

  if (!isOpen) return null;

  const toolsSec = filteredSections.find((s) => s.id === 'tools');
  const rightSecs = filteredSections.filter((s) => s.id !== 'tools');

  return (
    <div
      className={modalStyles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-dialog-title"
      data-testid="keyboard-shortcuts-modal"
    >
      <div
        ref={dialogRef}
        className={`${modalStyles.modalCard} ${styles.shortcutsCard}`}
        onClick={(e) => e.stopPropagation()}
        data-testid="shortcuts-modal-card"
      >
        <ModalHeader
          icon={Keyboard}
          title="Keyboard Shortcuts"
          subtitle="Quick keyboard references for tools and editing"
          titleId="shortcuts-dialog-title"
          onClose={onClose}
          closeTestId="btn-close-shortcuts-modal"
        />

        <div className={styles.searchBarRow}>
          <div className={styles.searchWrap}>
            <Search size={14} className={styles.searchIcon} />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter shortcuts (e.g. Crop, Ctrl+T, Brush)..."
              className={`${modalStyles.textInput} ${styles.searchInput}`}
              data-testid="shortcuts-filter-input"
            />
            {filterText && (
              <button
                type="button"
                className={styles.clearBtn}
                onClick={() => setFilterText('')}
                aria-label="Clear filter"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        <div className={styles.modalBody} data-testid="shortcuts-list-container">
          {filteredSections.length === 0 ? (
            <div className={styles.emptyMsg}>No shortcuts match &ldquo;{filterText}&rdquo;.</div>
          ) : (
            <div className={styles.columnsGrid}>
              {toolsSec && (
                <div className={styles.column}>
                  <div className={styles.sectionCard}>
                    <h3 className={styles.sectionHeading}>{toolsSec.title}</h3>
                    <ul className={styles.shortcutsList}>
                      {toolsSec.shortcuts.map((s, idx) => (
                        <li key={idx} className={styles.shortcutRow}>
                          <span className={styles.shortcutDesc}>{s.desc}</span>
                          <div className={styles.keysGroup}>
                            <KeyCombo keys={s.keys} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {rightSecs.length > 0 && (
                <div className={styles.column}>
                  {rightSecs.map((sec) => (
                    <div key={sec.id} className={styles.sectionCard}>
                      <h3 className={styles.sectionHeading}>{sec.title}</h3>
                      <ul className={styles.shortcutsList}>
                        {sec.shortcuts.map((s, idx) => (
                          <li key={idx} className={styles.shortcutRow}>
                            <span className={styles.shortcutDesc}>{s.desc}</span>
                            <div className={styles.keysGroup}>
                              <KeyCombo keys={s.keys} />
                              {s.orKeys && (
                                <>
                                  <span className={styles.keyOr}>/</span>
                                  <KeyCombo keys={s.orKeys} />
                                </>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <ModalFooter
          leftContent={
            <span className={styles.footerHint}>
              Press <kbd className={styles.footerKbd}>Ctrl</kbd> + <kbd className={styles.footerKbd}>/</kbd> anytime
            </span>
          }
        >
          <button
            type="button"
            className={modalStyles.btnPrimary}
            onClick={onClose}
            data-testid="btn-footer-close-shortcuts"
          >
            Close
          </button>
        </ModalFooter>
      </div>
    </div>
  );
}

export default KeyboardShortcutsModal;

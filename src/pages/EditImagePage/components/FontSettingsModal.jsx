import { useState } from 'react';
import {
  SlidersHorizontal,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  List,
  ListOrdered,
  Underline,
  Strikethrough,
  Superscript,
  Subscript,
} from 'lucide-react';
import {
  modalStyles,
  ModalHeader,
  useDraggableModal,
  useModalBehavior,
} from './ModalSystem';
import { SearchableFontSelect } from './SearchableFontSelect';
import {
  getStyleAtRange,
  getEffectiveParagraphStyles,
  getSelectedParagraphIndices,
} from '../utils/richTextUtils';
import { BLEND_MODE_GROUPS } from '../utils/layerEffectsCompositor';
import styles from './FontSettingsModal.module.css';

const FONT_WEIGHTS = [
  { value: 'normal', label: 'Regular (400)' },
  { value: '500', label: 'Medium (500)' },
  { value: '600', label: 'SemiBold (600)' },
  { value: 'bold', label: 'Bold (700)' },
  { value: '800', label: 'ExtraBold (800)' },
  { value: '900', label: 'Black (900)' },
  { value: '300', label: 'Light (300)' },
];

const EFFECT_ITEMS = [
  { id: 'dropShadow', label: 'Drop Shadow', defaults: { blendMode: 'multiply', color: '#000000', opacity: 75, angle: 135, distance: 8, spread: 0, blur: 16 } },
  { id: 'innerShadow', label: 'Inner Shadow', defaults: { blendMode: 'multiply', color: '#000000', opacity: 50, angle: 135, distance: 5, blur: 8 } },
  { id: 'outerGlow', label: 'Outer Glow', defaults: { blendMode: 'screen', color: '#a855f7', opacity: 80, spread: 0, blur: 16 } },
  { id: 'innerGlow', label: 'Inner Glow', defaults: { blendMode: 'screen', color: '#ffffff', opacity: 60, blur: 10 } },
  { id: 'stroke', label: 'Stroke / Outline', defaults: { size: 3, position: 'outside', blendMode: 'normal', color: '#000000', opacity: 100 } },
  { id: 'gradientOverlay', label: 'Gradient Overlay', defaults: { color1: '#873bfa', color2: '#ec4899', angle: 90, opacity: 100, blendMode: 'normal' } },
  { id: 'colorOverlay', label: 'Color Overlay', defaults: { color: '#873bfa', blendMode: 'normal', opacity: 100 } },
  { id: 'patternOverlay', label: 'Pattern Overlay', defaults: { pattern: 'dots', scale: 100, opacity: 75, blendMode: 'overlay' } },
  { id: 'bevelEmboss', label: 'Bevel & Emboss', defaults: { style: 'inner-bevel', size: 5, depth: 100, angle: 135 } },
  { id: 'satin', label: 'Satin', defaults: { blendMode: 'multiply', color: '#000000', opacity: 50, angle: 45, distance: 10, size: 14 } },
];

export function FontSettingsModal({
  isOpen,
  layer,
  textSelection,
  onUpdateCharacter,
  onUpdateParagraph,
  onUpdateLayerRaw,
  onClose,
  embedded = false,
  forcedTab = null,
}) {
  const [internalTab, setInternalTab] = useState('character');
  const activeTab = forcedTab || internalTab;
  const setActiveTab = setInternalTab;
  const [expandedEffect, setExpandedEffect] = useState('dropShadow');

  const { modalRef, position, dragHandleProps } = useDraggableModal({
    isOpen,
    defaultWidth: 368,
    defaultHeight: 520,
    persistKey: 'font-settings-modal',
  });

  useModalBehavior({
    isOpen: Boolean(isOpen && !embedded),
    dialogRef: modalRef,
    trapFocus: false,
    preventEscapeClose: false,
    onEscape: onClose,
    capture: false,
  });

  if (!isOpen || !layer) return null;

  const hasRange = Boolean(textSelection && textSelection.start !== textSelection.end);
  const charStyle = hasRange
    ? getStyleAtRange(layer, textSelection.start, textSelection.end)
    : getStyleAtRange(layer, 0, 0);

  const paraIndices = hasRange
    ? getSelectedParagraphIndices(layer.text || '', textSelection.start, textSelection.end)
    : [0];
  const allParaStyles = getEffectiveParagraphStyles(layer);
  const paraStyle = allParaStyles[paraIndices[0]] || allParaStyles[0] || {};

  const layerStyles = layer.styles || {};

  const updateEffect = (effectId, patch) => {
    const def = EFFECT_ITEMS.find((e) => e.id === effectId)?.defaults || {};
    const cur = layerStyles[effectId] || {};
    const nextStyles = {
      ...layerStyles,
      [effectId]: {
        ...def,
        ...cur,
        ...patch,
      },
    };
    onUpdateLayerRaw?.({ styles: nextStyles }, true);
  };

  const getEffect = (effectId) => {
    const def = EFFECT_ITEMS.find((e) => e.id === effectId)?.defaults || {};
    return { ...def, ...(layerStyles[effectId] || {}), enabled: Boolean(layerStyles[effectId]?.enabled) };
  };

  const content = (
    <>
      {!(embedded && forcedTab) && (
        <div className={styles.tabsBar} role="tablist">
          {[
            { id: 'character', label: 'Character' },
            { id: 'paragraph', label: 'Paragraph' },
            { id: 'effects', label: 'Effects' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`${styles.tabBtn} ${activeTab === tab.id ? styles.tabBtnActive : ''}`}
              onClick={() => setActiveTab(tab.id)}
              data-testid={`font-settings-tab-${tab.id}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      <div className={`${modalStyles.modalBody} ${styles.body} ${embedded ? styles.embeddedBody : ''}`}>
          {activeTab === 'character' && (
            <div className={styles.sectionStack}>
              <div className={styles.fieldGroup}>
                <span className={styles.label}>Font Family</span>
                <SearchableFontSelect
                  value={charStyle.fontFamily || 'Poppins'}
                  onChange={(font) => onUpdateCharacter?.({ fontFamily: font })}
                  dataTestId="fs-font-family"
                />
              </div>

              <div className={styles.twoCol}>
                <label className={styles.fieldGroup}>
                  <span className={styles.label}>Weight</span>
                  <select
                    className={styles.select}
                    value={String(charStyle.fontWeight || 'normal')}
                    onChange={(e) => onUpdateCharacter?.({ fontWeight: e.target.value })}
                    data-testid="fs-font-weight"
                  >
                    {FONT_WEIGHTS.map((w) => (
                      <option key={w.value} value={w.value}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className={styles.fieldGroup}>
                  <span className={styles.label}>Style</span>
                  <select
                    className={styles.select}
                    value={charStyle.fontStyle || 'normal'}
                    onChange={(e) => onUpdateCharacter?.({ fontStyle: e.target.value })}
                    data-testid="fs-font-style"
                  >
                    <option value="normal">Normal</option>
                    <option value="italic">Italic</option>
                  </select>
                </label>
              </div>

              <div className={styles.twoCol}>
                <label className={styles.fieldGroup}>
                  <span className={styles.label}>Font Size (px)</span>
                  <input
                    type="number"
                    min="4"
                    max="500"
                    step="0.5"
                    className={styles.numInput}
                    value={charStyle.fontSize || 32}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (Number.isFinite(v) && v >= 4) onUpdateCharacter?.({ fontSize: v });
                    }}
                    data-testid="fs-font-size"
                  />
                </label>

                <label className={styles.fieldGroup}>
                  <span className={styles.label}>Line Height</span>
                  <input
                    type="number"
                    min="0.6"
                    max="4"
                    step="0.05"
                    className={styles.numInput}
                    value={paraStyle.lineHeight ?? layer.lineHeight ?? 1.2}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (Number.isFinite(v) && v >= 0.6) onUpdateParagraph?.({ lineHeight: v });
                    }}
                    data-testid="fs-line-height"
                  />
                </label>
              </div>

              <div className={styles.twoCol}>
                <label className={styles.fieldGroup}>
                  <span className={styles.label}>Letter Spacing (px)</span>
                  <input
                    type="number"
                    min="-20"
                    max="100"
                    step="0.5"
                    className={styles.numInput}
                    value={charStyle.letterSpacing ?? 0}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (Number.isFinite(v)) onUpdateCharacter?.({ letterSpacing: v });
                    }}
                    data-testid="fs-letter-spacing"
                  />
                </label>

                <label className={styles.fieldGroup}>
                  <span className={styles.label}>Word Spacing (px)</span>
                  <input
                    type="number"
                    min="-20"
                    max="100"
                    step="1"
                    className={styles.numInput}
                    value={charStyle.wordSpacing ?? 0}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (Number.isFinite(v)) onUpdateCharacter?.({ wordSpacing: v });
                    }}
                    data-testid="fs-word-spacing"
                  />
                </label>
              </div>

              <div className={styles.twoCol}>
                <label className={styles.fieldGroup}>
                  <span className={styles.label}>Horizontal Scale (%)</span>
                  <input
                    type="number"
                    min="25"
                    max="300"
                    step="5"
                    className={styles.numInput}
                    value={charStyle.horizontalScale ?? 100}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (Number.isFinite(v) && v >= 25) onUpdateCharacter?.({ horizontalScale: v });
                    }}
                    data-testid="fs-h-scale"
                  />
                </label>

                <label className={styles.fieldGroup}>
                  <span className={styles.label}>Vertical Scale (%)</span>
                  <input
                    type="number"
                    min="25"
                    max="300"
                    step="5"
                    className={styles.numInput}
                    value={charStyle.verticalScale ?? 100}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (Number.isFinite(v) && v >= 25) onUpdateCharacter?.({ verticalScale: v });
                    }}
                    data-testid="fs-v-scale"
                  />
                </label>
              </div>

              <div className={styles.twoCol}>
                <label className={styles.fieldGroup}>
                  <span className={styles.label}>Baseline Shift (px)</span>
                  <input
                    type="number"
                    min="-80"
                    max="80"
                    step="1"
                    className={styles.numInput}
                    value={charStyle.baselineShift ?? 0}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (Number.isFinite(v)) onUpdateCharacter?.({ baselineShift: v });
                    }}
                    data-testid="fs-baseline-shift"
                  />
                </label>

                <label className={styles.fieldGroup}>
                  <span className={styles.label}>Kerning</span>
                  <select
                    className={styles.select}
                    value={charStyle.kerning === false ? 'none' : 'metrics'}
                    onChange={(e) => onUpdateCharacter?.({ kerning: e.target.value !== 'none' })}
                    data-testid="fs-kerning"
                  >
                    <option value="metrics">Metrics (Auto)</option>
                    <option value="none">0 (None)</option>
                  </select>
                </label>
              </div>

              <div className={styles.twoCol}>
                <label className={styles.fieldGroup}>
                  <span className={styles.label}>Text Color</span>
                  <div className={styles.colorRow}>
                    <input
                      type="color"
                      className={styles.colorPicker}
                      value={charStyle.color || '#000000'}
                      onChange={(e) => onUpdateCharacter?.({ color: e.target.value })}
                      data-testid="fs-text-color"
                    />
                    <span className={styles.hexText}>{(charStyle.color || '#000000').toUpperCase()}</span>
                  </div>
                </label>

                <div className={styles.fieldGroup}>
                  <span className={styles.label}>Stroke (Color / px)</span>
                  <div className={styles.colorRow}>
                    <input
                      type="color"
                      className={styles.colorPicker}
                      value={charStyle.strokeColor || '#000000'}
                      onChange={(e) =>
                        onUpdateCharacter?.({
                          strokeColor: e.target.value,
                          strokeWidth: charStyle.strokeWidth || 1,
                        })
                      }
                      data-testid="fs-stroke-color"
                    />
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      className={styles.numInput}
                      value={charStyle.strokeWidth ?? 0}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v) && v >= 0) {
                          onUpdateCharacter?.({
                            strokeWidth: v,
                            strokeColor: charStyle.strokeColor || '#000000',
                          });
                        }
                      }}
                      data-testid="fs-stroke-width"
                    />
                  </div>
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <span className={styles.label}>Character Decorations & Case</span>
                <div className={styles.toggleStrip}>
                  <button
                    type="button"
                    className={`${styles.toggleBtn} ${charStyle.underline ? styles.toggleBtnActive : ''}`}
                    onClick={() => onUpdateCharacter?.({ underline: !charStyle.underline })}
                    title="Underline"
                    data-testid="fs-btn-underline"
                  >
                    <Underline size={14} />
                  </button>
                  <button
                    type="button"
                    className={`${styles.toggleBtn} ${charStyle.strikethrough ? styles.toggleBtnActive : ''}`}
                    onClick={() => onUpdateCharacter?.({ strikethrough: !charStyle.strikethrough })}
                    title="Strikethrough"
                    data-testid="fs-btn-strikethrough"
                  >
                    <Strikethrough size={14} />
                  </button>
                  <button
                    type="button"
                    className={`${styles.toggleBtn} ${charStyle.superscript ? styles.toggleBtnActive : ''}`}
                    onClick={() =>
                      onUpdateCharacter?.({
                        superscript: !charStyle.superscript,
                        subscript: false,
                      })
                    }
                    title="Superscript"
                    data-testid="fs-btn-superscript"
                  >
                    <Superscript size={14} />
                  </button>
                  <button
                    type="button"
                    className={`${styles.toggleBtn} ${charStyle.subscript ? styles.toggleBtnActive : ''}`}
                    onClick={() =>
                      onUpdateCharacter?.({
                        subscript: !charStyle.subscript,
                        superscript: false,
                      })
                    }
                    title="Subscript"
                    data-testid="fs-btn-subscript"
                  >
                    <Subscript size={14} />
                  </button>
                  <button
                    type="button"
                    className={`${styles.toggleBtn} ${charStyle.allCaps ? styles.toggleBtnActive : ''}`}
                    onClick={() =>
                      onUpdateCharacter?.({
                        allCaps: !charStyle.allCaps,
                        smallCaps: false,
                      })
                    }
                    title="All Caps"
                    data-testid="fs-btn-allcaps"
                  >
                    TT
                  </button>
                  <button
                    type="button"
                    className={`${styles.toggleBtn} ${charStyle.smallCaps ? styles.toggleBtnActive : ''}`}
                    onClick={() =>
                      onUpdateCharacter?.({
                        smallCaps: !charStyle.smallCaps,
                        allCaps: false,
                      })
                    }
                    title="Small Caps"
                    data-testid="fs-btn-smallcaps"
                  >
                    Tt
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'paragraph' && (
            <div className={styles.sectionStack}>
              <div className={styles.fieldGroup}>
                <span className={styles.label}>Alignment</span>
                <div className={styles.toggleStrip}>
                  {[
                    { id: 'left', icon: AlignLeft, title: 'Align Left' },
                    { id: 'center', icon: AlignCenter, title: 'Align Center' },
                    { id: 'right', icon: AlignRight, title: 'Align Right' },
                    { id: 'justify', icon: AlignJustify, title: 'Justify' },
                  ].map((al) => {
                    const Icon = al.icon;
                    return (
                      <button
                        key={al.id}
                        type="button"
                        className={`${styles.toggleBtn} ${(paraStyle.align || 'left') === al.id ? styles.toggleBtnActive : ''}`}
                        onClick={() => onUpdateParagraph?.({ align: al.id })}
                        title={al.title}
                        data-testid={`fs-align-${al.id}`}
                      >
                        <Icon size={14} />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={styles.twoCol}>
                <label className={styles.fieldGroup}>
                  <span className={styles.label}>Line Height / Leading</span>
                  <input
                    type="number"
                    min="0.6"
                    max="4"
                    step="0.05"
                    className={styles.numInput}
                    value={paraStyle.lineHeight ?? 1.2}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (Number.isFinite(v) && v >= 0.6) onUpdateParagraph?.({ lineHeight: v });
                    }}
                    data-testid="fs-para-line-height"
                  />
                </label>

                <label className={styles.fieldGroup}>
                  <span className={styles.label}>First-Line Indent (px)</span>
                  <input
                    type="number"
                    min="-100"
                    max="200"
                    step="2"
                    className={styles.numInput}
                    value={paraStyle.firstLineIndent ?? 0}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (Number.isFinite(v)) onUpdateParagraph?.({ firstLineIndent: v });
                    }}
                    data-testid="fs-first-indent"
                  />
                </label>
              </div>

              <div className={styles.twoCol}>
                <label className={styles.fieldGroup}>
                  <span className={styles.label}>Space Before (px)</span>
                  <input
                    type="number"
                    min="0"
                    max="200"
                    step="2"
                    className={styles.numInput}
                    value={paraStyle.spaceBefore ?? 0}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (Number.isFinite(v) && v >= 0) onUpdateParagraph?.({ spaceBefore: v });
                    }}
                    data-testid="fs-space-before"
                  />
                </label>

                <label className={styles.fieldGroup}>
                  <span className={styles.label}>Space After (px)</span>
                  <input
                    type="number"
                    min="0"
                    max="200"
                    step="2"
                    className={styles.numInput}
                    value={paraStyle.spaceAfter ?? 0}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (Number.isFinite(v) && v >= 0) onUpdateParagraph?.({ spaceAfter: v });
                    }}
                    data-testid="fs-space-after"
                  />
                </label>
              </div>

              <div className={styles.twoCol}>
                <label className={styles.fieldGroup}>
                  <span className={styles.label}>Left Indent (px)</span>
                  <input
                    type="number"
                    min="0"
                    max="200"
                    step="2"
                    className={styles.numInput}
                    value={paraStyle.leftIndent ?? 0}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (Number.isFinite(v) && v >= 0) onUpdateParagraph?.({ leftIndent: v });
                    }}
                    data-testid="fs-left-indent"
                  />
                </label>

                <label className={styles.fieldGroup}>
                  <span className={styles.label}>Right Indent (px)</span>
                  <input
                    type="number"
                    min="0"
                    max="200"
                    step="2"
                    className={styles.numInput}
                    value={paraStyle.rightIndent ?? 0}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (Number.isFinite(v) && v >= 0) onUpdateParagraph?.({ rightIndent: v });
                    }}
                    data-testid="fs-right-indent"
                  />
                </label>
              </div>

              <div className={styles.twoCol}>
                <div className={styles.fieldGroup}>
                  <span className={styles.label}>Lists</span>
                  <div className={styles.toggleStrip}>
                    <button
                      type="button"
                      className={`${styles.toggleBtn} ${(paraStyle.listType || 'none') === 'none' ? styles.toggleBtnActive : ''}`}
                      onClick={() => onUpdateParagraph?.({ listType: 'none' })}
                      title="No List"
                      data-testid="fs-list-none"
                    >
                      None
                    </button>
                    <button
                      type="button"
                      className={`${styles.toggleBtn} ${paraStyle.listType === 'bullet' ? styles.toggleBtnActive : ''}`}
                      onClick={() =>
                        onUpdateParagraph?.({
                          listType: paraStyle.listType === 'bullet' ? 'none' : 'bullet',
                        })
                      }
                      title="Bullet List"
                      data-testid="fs-list-bullet"
                    >
                      <List size={14} />
                    </button>
                    <button
                      type="button"
                      className={`${styles.toggleBtn} ${paraStyle.listType === 'number' ? styles.toggleBtnActive : ''}`}
                      onClick={() =>
                        onUpdateParagraph?.({
                          listType: paraStyle.listType === 'number' ? 'none' : 'number',
                        })
                      }
                      title="Numbered List"
                      data-testid="fs-list-number"
                    >
                      <ListOrdered size={14} />
                    </button>
                  </div>
                </div>

                <label className={styles.fieldGroup}>
                  <span className={styles.label}>Text Direction</span>
                  <select
                    className={styles.select}
                    value={paraStyle.direction || 'ltr'}
                    onChange={(e) => onUpdateParagraph?.({ direction: e.target.value })}
                    data-testid="fs-direction"
                  >
                    <option value="ltr">Left to Right (LTR)</option>
                    <option value="rtl">Right to Left (RTL)</option>
                  </select>
                </label>
              </div>

              <div className={styles.fieldGroup}>
                <span className={styles.label}>Text Flow / Wrapping</span>
                <div className={styles.toggleStrip}>
                  <button
                    type="button"
                    className={`${styles.toggleBtn} ${layer.autoWidth ? styles.toggleBtnActive : ''}`}
                    onClick={() => onUpdateLayerRaw?.({ autoWidth: true, isParagraph: false }, true)}
                    data-testid="fs-flow-point"
                  >
                    Point Text (No Wrap)
                  </button>
                  <button
                    type="button"
                    className={`${styles.toggleBtn} ${!layer.autoWidth ? styles.toggleBtnActive : ''}`}
                    onClick={() => onUpdateLayerRaw?.({ autoWidth: false, isParagraph: true }, true)}
                    data-testid="fs-flow-wrap"
                  >
                    Paragraph Wrap
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'effects' && (
            <div className={styles.sectionStack}>
              <div className={styles.twoCol}>
                <label className={styles.fieldGroup}>
                  <span className={styles.label}>Blend Mode</span>
                  <select
                    className={styles.select}
                    value={layer.blendMode || 'normal'}
                    onChange={(e) => onUpdateLayerRaw?.({ blendMode: e.target.value }, true)}
                    data-testid="fs-blend-mode"
                  >
                    {BLEND_MODE_GROUPS.map((grp) => (
                      <optgroup key={grp.group} label={grp.group}>
                        {grp.modes.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </label>

                <label className={styles.fieldGroup}>
                  <span className={styles.label}>Effect / Layer Opacity (%)</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    className={styles.numInput}
                    value={layer.opacity ?? 100}
                    onChange={(e) => {
                      const v = Math.max(0, Math.min(100, Number(e.target.value)));
                      if (Number.isFinite(v)) onUpdateLayerRaw?.({ opacity: v }, true);
                    }}
                    data-testid="fs-effect-opacity"
                  />
                </label>
              </div>

              <label className={styles.fieldGroup}>
                <span className={styles.label}>Fill Opacity ({layer.fillOpacity ?? 100}%)</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  className={modalStyles.rangeInput}
                  value={layer.fillOpacity ?? 100}
                  onChange={(e) => onUpdateLayerRaw?.({ fillOpacity: Number(e.target.value) }, true)}
                  data-testid="fs-fill-opacity"
                />
              </label>

              <div className={styles.effectsList}>
                {EFFECT_ITEMS.map((item) => {
                  const eff = getEffect(item.id);
                  const isExp = expandedEffect === item.id;
                  return (
                    <div key={item.id} className={styles.effectCard}>
                      <div className={styles.effectHeader}>
                        <label className={styles.effectCheckLabel}>
                          <input
                            type="checkbox"
                            checked={eff.enabled}
                            onChange={(e) => {
                              updateEffect(item.id, { enabled: e.target.checked });
                              if (e.target.checked) setExpandedEffect(item.id);
                            }}
                            data-testid={`fs-effect-toggle-${item.id}`}
                          />
                          <span>{item.label}</span>
                        </label>
                        <button
                          type="button"
                          className={styles.expandBtn}
                          onClick={() => setExpandedEffect(isExp ? null : item.id)}
                        >
                          {isExp ? 'Hide' : 'Edit'}
                        </button>
                      </div>

                      {isExp && (
                        <div className={styles.effectBody}>
                          {item.id === 'gradientOverlay' ? (
                            <div className={styles.twoCol}>
                              <label className={styles.fieldGroup}>
                                <span className={styles.label}>Color 1</span>
                                <input
                                  type="color"
                                  className={styles.colorPicker}
                                  value={eff.color1}
                                  onChange={(e) => updateEffect(item.id, { enabled: true, color1: e.target.value })}
                                />
                              </label>
                              <label className={styles.fieldGroup}>
                                <span className={styles.label}>Color 2</span>
                                <input
                                  type="color"
                                  className={styles.colorPicker}
                                  value={eff.color2}
                                  onChange={(e) => updateEffect(item.id, { enabled: true, color2: e.target.value })}
                                />
                              </label>
                              <label className={styles.fieldGroup}>
                                <span className={styles.label}>Angle ({eff.angle}°)</span>
                                <input
                                  type="number"
                                  min="0"
                                  max="360"
                                  className={styles.numInput}
                                  value={eff.angle}
                                  onChange={(e) => updateEffect(item.id, { enabled: true, angle: Number(e.target.value) })}
                                />
                              </label>
                              <label className={styles.fieldGroup}>
                                <span className={styles.label}>Opacity (%)</span>
                                <input
                                  type="number"
                                  min="0"
                                  max="100"
                                  className={styles.numInput}
                                  value={eff.opacity}
                                  onChange={(e) => updateEffect(item.id, { enabled: true, opacity: Number(e.target.value) })}
                                />
                              </label>
                            </div>
                          ) : item.id === 'patternOverlay' ? (
                            <div className={styles.twoCol}>
                              <label className={styles.fieldGroup}>
                                <span className={styles.label}>Pattern</span>
                                <select
                                  className={styles.select}
                                  value={eff.pattern}
                                  onChange={(e) => updateEffect(item.id, { enabled: true, pattern: e.target.value })}
                                >
                                  <option value="dots">Dots</option>
                                  <option value="stripes">Stripes</option>
                                  <option value="diagonal">Diagonal</option>
                                  <option value="grid">Grid</option>
                                  <option value="checkerboard">Checkerboard</option>
                                </select>
                              </label>
                              <label className={styles.fieldGroup}>
                                <span className={styles.label}>Scale (%)</span>
                                <input
                                  type="number"
                                  min="25"
                                  max="300"
                                  className={styles.numInput}
                                  value={eff.scale}
                                  onChange={(e) => updateEffect(item.id, { enabled: true, scale: Number(e.target.value) })}
                                />
                              </label>
                            </div>
                          ) : item.id === 'bevelEmboss' ? (
                            <div className={styles.twoCol}>
                              <label className={styles.fieldGroup}>
                                <span className={styles.label}>Size (px)</span>
                                <input
                                  type="number"
                                  min="1"
                                  max="50"
                                  className={styles.numInput}
                                  value={eff.size}
                                  onChange={(e) => updateEffect(item.id, { enabled: true, size: Number(e.target.value) })}
                                />
                              </label>
                              <label className={styles.fieldGroup}>
                                <span className={styles.label}>Depth (%)</span>
                                <input
                                  type="number"
                                  min="10"
                                  max="500"
                                  className={styles.numInput}
                                  value={eff.depth}
                                  onChange={(e) => updateEffect(item.id, { enabled: true, depth: Number(e.target.value) })}
                                />
                              </label>
                            </div>
                          ) : (
                            <div className={styles.twoCol}>
                              {eff.color !== undefined && (
                                <label className={styles.fieldGroup}>
                                  <span className={styles.label}>Color</span>
                                  <input
                                    type="color"
                                    className={styles.colorPicker}
                                    value={eff.color}
                                    onChange={(e) => updateEffect(item.id, { enabled: true, color: e.target.value })}
                                  />
                                </label>
                              )}
                              {eff.opacity !== undefined && (
                                <label className={styles.fieldGroup}>
                                  <span className={styles.label}>Opacity (%)</span>
                                  <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    className={styles.numInput}
                                    value={eff.opacity}
                                    onChange={(e) => updateEffect(item.id, { enabled: true, opacity: Number(e.target.value) })}
                                  />
                                </label>
                              )}
                              {eff.blur !== undefined && (
                                <label className={styles.fieldGroup}>
                                  <span className={styles.label}>Blur / Size (px)</span>
                                  <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    className={styles.numInput}
                                    value={eff.blur}
                                    onChange={(e) => updateEffect(item.id, { enabled: true, blur: Number(e.target.value) })}
                                  />
                                </label>
                              )}
                              {eff.size !== undefined && (
                                <label className={styles.fieldGroup}>
                                  <span className={styles.label}>Size (px)</span>
                                  <input
                                    type="number"
                                    min="1"
                                    max="100"
                                    className={styles.numInput}
                                    value={eff.size}
                                    onChange={(e) => updateEffect(item.id, { enabled: true, size: Number(e.target.value) })}
                                  />
                                </label>
                              )}
                              {eff.distance !== undefined && (
                                <label className={styles.fieldGroup}>
                                  <span className={styles.label}>Distance (px)</span>
                                  <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    className={styles.numInput}
                                    value={eff.distance}
                                    onChange={(e) => updateEffect(item.id, { enabled: true, distance: Number(e.target.value) })}
                                  />
                                </label>
                              )}
                              {eff.angle !== undefined && (
                                <label className={styles.fieldGroup}>
                                  <span className={styles.label}>Angle (°)</span>
                                  <input
                                    type="number"
                                    min="0"
                                    max="360"
                                    className={styles.numInput}
                                    value={eff.angle}
                                    onChange={(e) => updateEffect(item.id, { enabled: true, angle: Number(e.target.value) })}
                                  />
                                </label>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
      </div>
    </>
  );

  if (embedded) {
    return (
      <div className={styles.embeddedRoot} data-testid="font-settings-modal">
        {content}
      </div>
    );
  }

  return (
    <div className={modalStyles.floatingLayer} data-testid="font-settings-modal-backdrop">
      <div
        ref={modalRef}
        className={`${modalStyles.floatingCard} ${styles.window}`}
        style={{ left: `${position.x}px`, top: `${position.y}px` }}
        data-testid="font-settings-modal"
        role="dialog"
        aria-label="Font Settings"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <ModalHeader
          icon={SlidersHorizontal}
          title="Font Settings"
          subtitle={hasRange ? 'Editing selected text range' : 'Editing text layer'}
          onClose={onClose}
          closeTestId="btn-font-settings-close"
          dragHandleProps={dragHandleProps}
        />
        {content}
      </div>
    </div>
  );
}

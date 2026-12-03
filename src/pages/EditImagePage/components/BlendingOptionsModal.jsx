import { useState, useEffect, useRef, useMemo } from 'react';
import { Layers, RotateCcw, Check } from 'lucide-react';
import { BLEND_MODE_GROUPS } from '../utils/layerEffectsCompositor';
import {
  modalStyles,
  ModalHeader,
  ModalFooter,
  AngleDial,
  useDraggableModal,
  useModalBehavior,
} from './ModalSystem';
import styles from './BlendingOptionsModal.module.css';

const SECTIONS = [
  { id: 'general', label: 'Blending Options' },
  { id: 'dropShadow', label: 'Drop Shadow', hasCheck: true },
  { id: 'innerShadow', label: 'Inner Shadow', hasCheck: true },
  { id: 'outerGlow', label: 'Outer Glow', hasCheck: true },
  { id: 'innerGlow', label: 'Inner Glow', hasCheck: true },
  { id: 'stroke', label: 'Stroke', hasCheck: true },
  { id: 'colorOverlay', label: 'Color Overlay', hasCheck: true },
  { id: 'gradientOverlay', label: 'Gradient Overlay', hasCheck: true },
  { id: 'patternOverlay', label: 'Pattern Overlay', hasCheck: true },
  { id: 'bevelEmboss', label: 'Bevel and Emboss', hasCheck: true },
  { id: 'satin', label: 'Satin', hasCheck: true },
];

function buildInitialStyles(layer) {
  const dsAngle = layer?.styles?.dropShadow?.angle ?? 135;
  return {
    blendMode: layer?.blendMode || 'normal',
    opacity: layer?.opacity ?? 100,
    fillOpacity: layer?.fillOpacity ?? 100,
    globalLightAngle: layer?.styles?.globalLightAngle ?? dsAngle,
    dropShadow: {
      enabled: Boolean(layer?.styles?.dropShadow?.enabled),
      blendMode: layer?.styles?.dropShadow?.blendMode || 'multiply',
      color: layer?.styles?.dropShadow?.color || '#000000',
      opacity: layer?.styles?.dropShadow?.opacity ?? 75,
      angle: dsAngle,
      useGlobalLight: layer?.styles?.dropShadow?.useGlobalLight ?? true,
      distance: layer?.styles?.dropShadow?.distance ?? 10,
      spread: layer?.styles?.dropShadow?.spread ?? 0,
      blur: layer?.styles?.dropShadow?.blur ?? 20,
    },
    innerShadow: {
      enabled: Boolean(layer?.styles?.innerShadow?.enabled),
      blendMode: layer?.styles?.innerShadow?.blendMode || 'multiply',
      color: layer?.styles?.innerShadow?.color || '#000000',
      opacity: layer?.styles?.innerShadow?.opacity ?? 50,
      angle: layer?.styles?.innerShadow?.angle ?? dsAngle,
      useGlobalLight: layer?.styles?.innerShadow?.useGlobalLight ?? true,
      distance: layer?.styles?.innerShadow?.distance ?? 5,
      blur: layer?.styles?.innerShadow?.blur ?? 8,
    },
    outerGlow: {
      enabled: Boolean(layer?.styles?.outerGlow?.enabled),
      blendMode: layer?.styles?.outerGlow?.blendMode || 'screen',
      color: layer?.styles?.outerGlow?.color || '#ffd700',
      opacity: layer?.styles?.outerGlow?.opacity ?? 75,
      spread: layer?.styles?.outerGlow?.spread ?? 0,
      blur: layer?.styles?.outerGlow?.blur ?? 15,
    },
    innerGlow: {
      enabled: Boolean(layer?.styles?.innerGlow?.enabled),
      blendMode: layer?.styles?.innerGlow?.blendMode || 'screen',
      color: layer?.styles?.innerGlow?.color || '#ffffff',
      opacity: layer?.styles?.innerGlow?.opacity ?? 60,
      blur: layer?.styles?.innerGlow?.blur ?? 10,
    },
    stroke: {
      enabled: Boolean(layer?.styles?.stroke?.enabled),
      size: layer?.styles?.stroke?.size ?? 3,
      position: layer?.styles?.stroke?.position || 'outside',
      blendMode: layer?.styles?.stroke?.blendMode || 'normal',
      color: layer?.styles?.stroke?.color || '#000000',
      opacity: layer?.styles?.stroke?.opacity ?? 100,
    },
    colorOverlay: {
      enabled: Boolean(layer?.styles?.colorOverlay?.enabled),
      color: layer?.styles?.colorOverlay?.color || '#873bfa',
      blendMode: layer?.styles?.colorOverlay?.blendMode || 'normal',
      opacity: layer?.styles?.colorOverlay?.opacity ?? 100,
    },
    gradientOverlay: {
      enabled: Boolean(layer?.styles?.gradientOverlay?.enabled),
      color1: layer?.styles?.gradientOverlay?.color1 || '#873bfa',
      color2: layer?.styles?.gradientOverlay?.color2 || '#ec4899',
      angle: layer?.styles?.gradientOverlay?.angle ?? 90,
      opacity: layer?.styles?.gradientOverlay?.opacity ?? 100,
      blendMode: layer?.styles?.gradientOverlay?.blendMode || 'normal',
    },
    patternOverlay: {
      enabled: Boolean(layer?.styles?.patternOverlay?.enabled),
      pattern: layer?.styles?.patternOverlay?.pattern || 'dots',
      scale: layer?.styles?.patternOverlay?.scale ?? 100,
      opacity: layer?.styles?.patternOverlay?.opacity ?? 75,
      blendMode: layer?.styles?.patternOverlay?.blendMode || 'overlay',
    },
    bevelEmboss: {
      enabled: Boolean(layer?.styles?.bevelEmboss?.enabled),
      style: layer?.styles?.bevelEmboss?.style || 'inner-bevel',
      size: layer?.styles?.bevelEmboss?.size ?? 5,
      depth: layer?.styles?.bevelEmboss?.depth ?? 100,
      angle: layer?.styles?.bevelEmboss?.angle ?? dsAngle,
      useGlobalLight: layer?.styles?.bevelEmboss?.useGlobalLight ?? true,
    },
    satin: {
      enabled: Boolean(layer?.styles?.satin?.enabled),
      blendMode: layer?.styles?.satin?.blendMode || 'multiply',
      color: layer?.styles?.satin?.color || '#000000',
      opacity: layer?.styles?.satin?.opacity ?? 50,
      angle: layer?.styles?.satin?.angle ?? 45,
      useGlobalLight: layer?.styles?.satin?.useGlobalLight ?? false,
      distance: layer?.styles?.satin?.distance ?? 10,
      size: layer?.styles?.satin?.size ?? 14,
    },
  };
}

function hexToRgba(hex, alpha = 1) {
  const clean = (hex || '#000000').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function BlendModeSelect({ value, onChange, testId }) {
  return (
    <select
      value={value || 'normal'}
      onChange={(e) => onChange(e.target.value)}
      className={modalStyles.selectInput}
      style={{ height: '30px' }}
      data-testid={testId}
    >
      {BLEND_MODE_GROUPS.map((group) => (
        <optgroup key={group.group} label={group.group}>
          {group.modes.map((bm) => (
            <option key={bm.value} value={bm.value}>
              {bm.label}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

function StyleSliderRow({ label, value, min = 0, max = 100, unit = '%', onChange, testId }) {
  const clamp = (v) => Math.max(min, Math.min(max, Number.isFinite(v) ? v : min));
  return (
    <div className={styles.paramRow}>
      <label className={styles.paramLabel}>{label}</label>
      <div className={styles.numBoxWrap}>
        <input
          type="number"
          min={min}
          max={max}
          value={value}
          onChange={(e) => {
            const parsed = parseInt(e.target.value, 10);
            if (!Number.isNaN(parsed)) onChange(clamp(parsed));
          }}
          className={styles.smallNumInput}
          aria-label={label}
        />
        <span className={styles.smallUnit}>{unit}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(clamp(Number(e.target.value)))}
        className={modalStyles.rangeInput}
        data-testid={testId}
      />
    </div>
  );
}

function StyleColorRow({ label, value, onChange, testId }) {
  return (
    <div className={styles.paramRow}>
      <label className={styles.paramLabel}>{label}</label>
      <div className={styles.colorRowControls}>
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={styles.colorSwatchInput}
          data-testid={testId}
        />
        <span className={styles.hexReadout}>{(value || '#000000').toUpperCase()}</span>
      </div>
    </div>
  );
}

function StyleAngleRow({ sectionKey, angle, useGlobalLight, onChangeAngle, onToggleGlobalLight, sliderTestId }) {
  return (
    <>
      <div className={styles.paramRow}>
        <label className={styles.paramLabel}>Angle</label>
        <div className={styles.angleControlRow}>
          <AngleDial
            value={angle}
            onChange={onChangeAngle}
            dialTestId={`dial-${sectionKey}-angle`}
            inputTestId={`input-${sectionKey}-angle`}
          />
          <label className={styles.globalLightLabel}>
            <input
              type="checkbox"
              className={modalStyles.checkboxInput}
              checked={Boolean(useGlobalLight)}
              onChange={(e) => onToggleGlobalLight(e.target.checked)}
              data-testid={`checkbox-${sectionKey}-global-light`}
            />
            <span>Use Global Light</span>
          </label>
        </div>
      </div>
      <div className={styles.hiddenRangeSync}>
        <input
          type="range"
          min="0"
          max="360"
          value={angle}
          onChange={(e) => onChangeAngle(Number(e.target.value))}
          className={modalStyles.rangeInput}
          data-testid={sliderTestId}
          aria-label={`${sectionKey} angle slider`}
        />
      </div>
    </>
  );
}

/**
 * Live checkerboard thumbnail preview rendering all active stylesState properties.
 */
function StylePreviewTile({ stylesState }) {
  const previewStyle = useMemo(() => {
    const shadows = [];
    const filters = [];

    if (stylesState.dropShadow?.enabled) {
      const ds = stylesState.dropShadow;
      const rad = ((ds.angle ?? 135) * Math.PI) / 180;
      const ox = Math.round(Math.cos(rad) * (ds.distance ?? 10) * 0.65);
      const oy = Math.round(Math.sin(rad) * (ds.distance ?? 10) * 0.65);
      const blur = Math.round((ds.blur ?? 20) * 0.65);
      filters.push(`drop-shadow(${ox}px ${oy}px ${blur}px ${hexToRgba(ds.color, (ds.opacity ?? 75) / 100)})`);
    }

    if (stylesState.outerGlow?.enabled) {
      const og = stylesState.outerGlow;
      shadows.push(`0 0 ${Math.round((og.blur ?? 15) * 0.75)}px ${Math.round((og.spread ?? 0) * 0.25)}px ${hexToRgba(og.color, (og.opacity ?? 75) / 100)}`);
    }

    if (stylesState.innerShadow?.enabled) {
      const is = stylesState.innerShadow;
      const rad = ((is.angle ?? 135) * Math.PI) / 180;
      const ox = Math.round(Math.cos(rad) * (is.distance ?? 5) * 0.65);
      const oy = Math.round(Math.sin(rad) * (is.distance ?? 5) * 0.65);
      shadows.push(`inset ${ox}px ${oy}px ${Math.round((is.blur ?? 8) * 0.65)}px ${hexToRgba(is.color, (is.opacity ?? 50) / 100)}`);
    }

    if (stylesState.innerGlow?.enabled) {
      const ig = stylesState.innerGlow;
      shadows.push(`inset 0 0 ${Math.round((ig.blur ?? 10) * 0.7)}px ${hexToRgba(ig.color, (ig.opacity ?? 60) / 100)}`);
    }

    if (stylesState.bevelEmboss?.enabled) {
      const be = stylesState.bevelEmboss;
      const s = Math.max(2, Math.round((be.size ?? 5) * 0.6));
      shadows.push(`inset ${s}px ${s}px ${s * 2}px rgba(255,255,255,0.45), inset -${s}px -${s}px ${s * 2}px rgba(0,0,0,0.45)`);
    }

    if (stylesState.satin?.enabled) {
      const sat = stylesState.satin;
      shadows.push(`inset 0 0 ${Math.round((sat.size ?? 14) * 0.9)}px ${hexToRgba(sat.color, ((sat.opacity ?? 50) / 100) * 0.75)}`);
    }

    let background = 'linear-gradient(135deg, #9353ff 0%, #6d28d9 100%)';
    if (stylesState.colorOverlay?.enabled) {
      const co = stylesState.colorOverlay;
      background = hexToRgba(co.color, (co.opacity ?? 100) / 100);
    }
    if (stylesState.gradientOverlay?.enabled) {
      const go = stylesState.gradientOverlay;
      background = `linear-gradient(${go.angle ?? 90}deg, ${go.color1 || '#873bfa'}, ${go.color2 || '#ec4899'})`;
    }

    const strokeStyle = stylesState.stroke?.enabled
      ? {
          outline: `${Math.min(8, stylesState.stroke.size || 3)}px solid ${hexToRgba(stylesState.stroke.color, (stylesState.stroke.opacity ?? 100) / 100)}`,
        }
      : {};

    return {
      background,
      boxShadow: shadows.length > 0 ? shadows.join(', ') : undefined,
      filter: filters.length > 0 ? filters.join(' ') : undefined,
      opacity: Math.max(0.05, (stylesState.opacity ?? 100) / 100),
      ...strokeStyle,
    };
  }, [stylesState]);

  return (
    <div className={styles.previewCardWrap} data-testid="layer-style-preview-tile">
      <div className={styles.previewCheckerTile}>
        <div className={styles.previewSampleBox} style={previewStyle} />
      </div>
      <span className={styles.previewCaption}>Live Preview</span>
    </div>
  );
}

export function BlendingOptionsModal({
  isOpen,
  layer,
  onClose,
  onApply,
  onLiveChange,
}) {
  const { modalRef, position, dragHandleProps } = useDraggableModal({
    isOpen: Boolean(isOpen && layer),
    defaultWidth: 740,
    defaultHeight: 500,
    persistKey: 'layer-style-modal',
  });

  const [activeSection, setActiveSection] = useState('dropShadow');
  const [stylesState, setStylesState] = useState(() => buildInitialStyles(layer));

  useEffect(() => {
    if (layer && isOpen) {
      setStylesState(buildInitialStyles(layer));
      setActiveSection('dropShadow');
    }
  }, [layer?.id, isOpen]);

  const isInitialMount = useRef(true);
  const currentLayerIdRef = useRef(layer?.id);

  useEffect(() => {
    if (!isOpen) return;
    if (currentLayerIdRef.current !== layer?.id) {
      currentLayerIdRef.current = layer?.id;
      isInitialMount.current = true;
      return;
    }
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    onLiveChange?.(stylesState);
  }, [stylesState, onLiveChange, layer?.id, isOpen]);

  useModalBehavior({
    isOpen: Boolean(isOpen && layer),
    dialogRef: modalRef,
    trapFocus: false,
    preventEscapeClose: false,
    onEscape: onClose,
    onEnter: () => onApply?.(stylesState),
    capture: false,
  });

  if (!isOpen || !layer) return null;

  const updateState = (updater) => {
    setStylesState((prev) => (typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }));
  };

  const updateAngle = (sectionKey, nextAngle) => {
    updateState((prev) => {
      const targetUsesGlobal = Boolean(prev[sectionKey]?.useGlobalLight);
      if (!targetUsesGlobal) {
        return {
          ...prev,
          [sectionKey]: { ...prev[sectionKey], angle: nextAngle },
        };
      }
      const next = { ...prev, globalLightAngle: nextAngle };
      ['dropShadow', 'innerShadow', 'bevelEmboss', 'satin'].forEach((k) => {
        if (k === sectionKey || next[k]?.useGlobalLight) {
          next[k] = { ...next[k], angle: nextAngle };
        }
      });
      return next;
    });
  };

  const toggleGlobalLight = (sectionKey, enabled) => {
    updateState((prev) => ({
      ...prev,
      [sectionKey]: {
        ...prev[sectionKey],
        useGlobalLight: enabled,
        angle: enabled ? prev.globalLightAngle : prev[sectionKey].angle,
      },
    }));
  };

  const toggleEffect = (effectKey, e) => {
    e?.stopPropagation();
    updateState((prev) => ({
      ...prev,
      [effectKey]: {
        ...prev[effectKey],
        enabled: !prev[effectKey]?.enabled,
      },
    }));
  };

  const handleResetAll = () => {
    updateState(buildInitialStyles({ blendMode: 'normal', opacity: 100, fillOpacity: 100, styles: {} }));
  };

  const activeLabel = SECTIONS.find((s) => s.id === activeSection)?.label || 'Layer Style';

  return (
    <div className={modalStyles.floatingLayer} data-testid="blending-options-modal">
      <div
        ref={modalRef}
        className={`${modalStyles.floatingCard} ${styles.layerStyleWindow}`}
        style={{ left: `${position.x}px`, top: `${position.y}px` }}
        role="dialog"
        aria-label={`Layer Style - ${layer.name || 'Layer'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <ModalHeader
          icon={Layers}
          title="Layer Style"
          subtitle={layer.name || 'Layer'}
          onClose={onClose}
          closeTestId="btn-close-blending-modal"
          headerTestId="blending-modal-header"
          dragHandleProps={dragHandleProps}
        />

        <div className={styles.modalBody}>
          {/* Left Effect Navigation Sidebar */}
          <div className={styles.sidebar} role="tablist" aria-label="Layer Styles">
            {SECTIONS.map((sec) => {
              const isEffect = Boolean(sec.hasCheck);
              const isChecked = isEffect ? Boolean(stylesState[sec.id]?.enabled) : false;
              const isActive = activeSection === sec.id;

              return (
                <div
                  key={sec.id}
                  role="tab"
                  aria-selected={isActive}
                  tabIndex={0}
                  className={`${styles.sidebarItem} ${isActive ? styles.sidebarItemActive : ''}`}
                  onClick={() => {
                    setActiveSection(sec.id);
                    if (isEffect && !stylesState[sec.id]?.enabled) {
                      updateState((prev) => ({
                        ...prev,
                        [sec.id]: { ...prev[sec.id], enabled: true },
                      }));
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveSection(sec.id);
                    }
                  }}
                  data-testid={`effect-tab-${sec.id}`}
                >
                  {isEffect ? (
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(e) => toggleEffect(sec.id, e)}
                      onClick={(e) => e.stopPropagation()}
                      className={styles.effectCheckbox}
                      aria-label={`Enable ${sec.label}`}
                      data-testid={`checkbox-effect-${sec.id}`}
                    />
                  ) : (
                    <span className={styles.generalDot} aria-hidden="true" />
                  )}
                  <span className={styles.sidebarLabel}>{sec.label}</span>
                </div>
              );
            })}
          </div>

          {/* Right Settings + Preview Grid */}
          <div className={styles.settingsContentArea}>
            <div className={styles.settingsHeaderRow}>
              <h4 className={styles.sectionHeading}>{activeLabel}</h4>
              {activeSection !== 'general' && (
                <label className={styles.sectionEnablePill}>
                  <input
                    type="checkbox"
                    className={modalStyles.checkboxInput}
                    checked={Boolean(stylesState[activeSection]?.enabled)}
                    onChange={(e) => toggleEffect(activeSection, e)}
                  />
                  <span>Enabled</span>
                </label>
              )}
            </div>

            <div className={styles.settingsWithPreviewGrid}>
              <div className={styles.controlsPane}>
                {activeSection === 'general' && (
                  <>
                    <div className={styles.paramRow}>
                      <label className={styles.paramLabel}>Blend Mode</label>
                      <BlendModeSelect
                        value={stylesState.blendMode}
                        onChange={(val) => updateState({ blendMode: val })}
                        testId="select-general-blend-mode"
                      />
                    </div>
                    <StyleSliderRow
                      label="Opacity"
                      value={stylesState.opacity}
                      onChange={(val) => updateState({ opacity: val })}
                      testId="slider-general-opacity"
                    />
                    <StyleSliderRow
                      label="Fill Opacity"
                      value={stylesState.fillOpacity}
                      onChange={(val) => updateState({ fillOpacity: val })}
                      testId="slider-general-fill-opacity"
                    />
                  </>
                )}

                {activeSection === 'dropShadow' && (
                  <>
                    <div className={styles.paramRow}>
                      <label className={styles.paramLabel}>Blend Mode</label>
                      <div className={styles.blendWithSwatch}>
                        <BlendModeSelect
                          value={stylesState.dropShadow.blendMode}
                          onChange={(val) =>
                            updateState((p) => ({ ...p, dropShadow: { ...p.dropShadow, blendMode: val } }))
                          }
                          testId="select-dropshadow-blend-mode"
                        />
                        <input
                          type="color"
                          value={stylesState.dropShadow.color}
                          onChange={(e) =>
                            updateState((p) => ({ ...p, dropShadow: { ...p.dropShadow, color: e.target.value } }))
                          }
                          className={styles.colorSwatchInput}
                          title="Shadow Color"
                          data-testid="color-dropshadow"
                        />
                      </div>
                    </div>
                    <StyleSliderRow
                      label="Opacity"
                      value={stylesState.dropShadow.opacity}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, dropShadow: { ...p.dropShadow, opacity: val } }))
                      }
                      testId="slider-dropshadow-opacity"
                    />
                    <StyleAngleRow
                      sectionKey="dropShadow"
                      angle={stylesState.dropShadow.angle}
                      useGlobalLight={stylesState.dropShadow.useGlobalLight}
                      onChangeAngle={(deg) => updateAngle('dropShadow', deg)}
                      onToggleGlobalLight={(en) => toggleGlobalLight('dropShadow', en)}
                      sliderTestId="slider-dropshadow-angle"
                    />
                    <StyleSliderRow
                      label="Distance"
                      min={0}
                      max={100}
                      unit="px"
                      value={stylesState.dropShadow.distance}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, dropShadow: { ...p.dropShadow, distance: val } }))
                      }
                      testId="slider-dropshadow-distance"
                    />
                    <StyleSliderRow
                      label="Spread"
                      min={0}
                      max={100}
                      unit="%"
                      value={stylesState.dropShadow.spread}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, dropShadow: { ...p.dropShadow, spread: val } }))
                      }
                      testId="slider-dropshadow-spread"
                    />
                    <StyleSliderRow
                      label="Size"
                      min={0}
                      max={100}
                      unit="px"
                      value={stylesState.dropShadow.blur}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, dropShadow: { ...p.dropShadow, blur: val } }))
                      }
                      testId="slider-dropshadow-blur"
                    />
                  </>
                )}

                {activeSection === 'innerShadow' && (
                  <>
                    <div className={styles.paramRow}>
                      <label className={styles.paramLabel}>Blend Mode</label>
                      <div className={styles.blendWithSwatch}>
                        <BlendModeSelect
                          value={stylesState.innerShadow.blendMode}
                          onChange={(val) =>
                            updateState((p) => ({ ...p, innerShadow: { ...p.innerShadow, blendMode: val } }))
                          }
                          testId="select-innershadow-blend-mode"
                        />
                        <input
                          type="color"
                          value={stylesState.innerShadow.color}
                          onChange={(e) =>
                            updateState((p) => ({ ...p, innerShadow: { ...p.innerShadow, color: e.target.value } }))
                          }
                          className={styles.colorSwatchInput}
                          title="Shadow Color"
                          data-testid="color-innershadow"
                        />
                      </div>
                    </div>
                    <StyleSliderRow
                      label="Opacity"
                      value={stylesState.innerShadow.opacity}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, innerShadow: { ...p.innerShadow, opacity: val } }))
                      }
                      testId="slider-innershadow-opacity"
                    />
                    <StyleAngleRow
                      sectionKey="innerShadow"
                      angle={stylesState.innerShadow.angle}
                      useGlobalLight={stylesState.innerShadow.useGlobalLight}
                      onChangeAngle={(deg) => updateAngle('innerShadow', deg)}
                      onToggleGlobalLight={(en) => toggleGlobalLight('innerShadow', en)}
                      sliderTestId="slider-innershadow-angle"
                    />
                    <StyleSliderRow
                      label="Distance"
                      min={0}
                      max={100}
                      unit="px"
                      value={stylesState.innerShadow.distance}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, innerShadow: { ...p.innerShadow, distance: val } }))
                      }
                      testId="slider-innershadow-distance"
                    />
                    <StyleSliderRow
                      label="Size"
                      min={0}
                      max={100}
                      unit="px"
                      value={stylesState.innerShadow.blur}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, innerShadow: { ...p.innerShadow, blur: val } }))
                      }
                      testId="slider-innershadow-blur"
                    />
                  </>
                )}

                {activeSection === 'outerGlow' && (
                  <>
                    <div className={styles.paramRow}>
                      <label className={styles.paramLabel}>Blend Mode</label>
                      <div className={styles.blendWithSwatch}>
                        <BlendModeSelect
                          value={stylesState.outerGlow.blendMode}
                          onChange={(val) =>
                            updateState((p) => ({ ...p, outerGlow: { ...p.outerGlow, blendMode: val } }))
                          }
                          testId="select-outerglow-blend-mode"
                        />
                        <input
                          type="color"
                          value={stylesState.outerGlow.color}
                          onChange={(e) =>
                            updateState((p) => ({ ...p, outerGlow: { ...p.outerGlow, color: e.target.value } }))
                          }
                          className={styles.colorSwatchInput}
                          title="Glow Color"
                          data-testid="color-outerglow"
                        />
                      </div>
                    </div>
                    <StyleSliderRow
                      label="Opacity"
                      value={stylesState.outerGlow.opacity}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, outerGlow: { ...p.outerGlow, opacity: val } }))
                      }
                      testId="slider-outerglow-opacity"
                    />
                    <StyleSliderRow
                      label="Size"
                      min={0}
                      max={120}
                      unit="px"
                      value={stylesState.outerGlow.blur}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, outerGlow: { ...p.outerGlow, blur: val } }))
                      }
                      testId="slider-outerglow-blur"
                    />
                    <StyleSliderRow
                      label="Spread"
                      min={0}
                      max={100}
                      unit="%"
                      value={stylesState.outerGlow.spread}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, outerGlow: { ...p.outerGlow, spread: val } }))
                      }
                      testId="slider-outerglow-spread"
                    />
                  </>
                )}

                {activeSection === 'innerGlow' && (
                  <>
                    <div className={styles.paramRow}>
                      <label className={styles.paramLabel}>Blend Mode</label>
                      <div className={styles.blendWithSwatch}>
                        <BlendModeSelect
                          value={stylesState.innerGlow.blendMode}
                          onChange={(val) =>
                            updateState((p) => ({ ...p, innerGlow: { ...p.innerGlow, blendMode: val } }))
                          }
                          testId="select-innerglow-blend-mode"
                        />
                        <input
                          type="color"
                          value={stylesState.innerGlow.color}
                          onChange={(e) =>
                            updateState((p) => ({ ...p, innerGlow: { ...p.innerGlow, color: e.target.value } }))
                          }
                          className={styles.colorSwatchInput}
                          title="Inner Glow Color"
                          data-testid="color-innerglow"
                        />
                      </div>
                    </div>
                    <StyleSliderRow
                      label="Opacity"
                      value={stylesState.innerGlow.opacity}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, innerGlow: { ...p.innerGlow, opacity: val } }))
                      }
                      testId="slider-innerglow-opacity"
                    />
                    <StyleSliderRow
                      label="Size"
                      min={0}
                      max={100}
                      unit="px"
                      value={stylesState.innerGlow.blur}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, innerGlow: { ...p.innerGlow, blur: val } }))
                      }
                      testId="slider-innerglow-blur"
                    />
                  </>
                )}

                {activeSection === 'stroke' && (
                  <>
                    <StyleSliderRow
                      label="Size"
                      min={1}
                      max={50}
                      unit="px"
                      value={stylesState.stroke.size}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, stroke: { ...p.stroke, size: val } }))
                      }
                      testId="slider-stroke-size"
                    />
                    <div className={styles.paramRow}>
                      <label className={styles.paramLabel}>Position</label>
                      <select
                        value={stylesState.stroke.position}
                        onChange={(e) =>
                          updateState((p) => ({ ...p, stroke: { ...p.stroke, position: e.target.value } }))
                        }
                        className={modalStyles.selectInput}
                        style={{ height: '30px' }}
                        data-testid="select-stroke-position"
                      >
                        <option value="outside">Outside</option>
                        <option value="inside">Inside</option>
                        <option value="center">Center</option>
                      </select>
                    </div>
                    <div className={styles.paramRow}>
                      <label className={styles.paramLabel}>Blend Mode</label>
                      <BlendModeSelect
                        value={stylesState.stroke.blendMode}
                        onChange={(val) =>
                          updateState((p) => ({ ...p, stroke: { ...p.stroke, blendMode: val } }))
                        }
                        testId="select-stroke-blend-mode"
                      />
                    </div>
                    <StyleSliderRow
                      label="Opacity"
                      value={stylesState.stroke.opacity}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, stroke: { ...p.stroke, opacity: val } }))
                      }
                      testId="slider-stroke-opacity"
                    />
                    <StyleColorRow
                      label="Color"
                      value={stylesState.stroke.color}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, stroke: { ...p.stroke, color: val } }))
                      }
                      testId="color-stroke"
                    />
                  </>
                )}

                {activeSection === 'colorOverlay' && (
                  <>
                    <div className={styles.paramRow}>
                      <label className={styles.paramLabel}>Blend Mode</label>
                      <BlendModeSelect
                        value={stylesState.colorOverlay.blendMode}
                        onChange={(val) =>
                          updateState((p) => ({ ...p, colorOverlay: { ...p.colorOverlay, blendMode: val } }))
                        }
                        testId="select-coloroverlay-blend-mode"
                      />
                    </div>
                    <StyleColorRow
                      label="Color"
                      value={stylesState.colorOverlay.color}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, colorOverlay: { ...p.colorOverlay, color: val } }))
                      }
                      testId="color-coloroverlay"
                    />
                    <StyleSliderRow
                      label="Opacity"
                      value={stylesState.colorOverlay.opacity}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, colorOverlay: { ...p.colorOverlay, opacity: val } }))
                      }
                      testId="slider-coloroverlay-opacity"
                    />
                  </>
                )}

                {activeSection === 'gradientOverlay' && (
                  <>
                    <div className={styles.paramRow}>
                      <label className={styles.paramLabel}>Blend Mode</label>
                      <BlendModeSelect
                        value={stylesState.gradientOverlay.blendMode}
                        onChange={(val) =>
                          updateState((p) => ({ ...p, gradientOverlay: { ...p.gradientOverlay, blendMode: val } }))
                        }
                        testId="select-gradientoverlay-blend-mode"
                      />
                    </div>
                    <StyleColorRow
                      label="Start Color"
                      value={stylesState.gradientOverlay.color1}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, gradientOverlay: { ...p.gradientOverlay, color1: val } }))
                      }
                      testId="color-gradient-start"
                    />
                    <StyleColorRow
                      label="End Color"
                      value={stylesState.gradientOverlay.color2}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, gradientOverlay: { ...p.gradientOverlay, color2: val } }))
                      }
                      testId="color-gradient-end"
                    />
                    <StyleSliderRow
                      label="Angle"
                      min={0}
                      max={360}
                      unit="°"
                      value={stylesState.gradientOverlay.angle}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, gradientOverlay: { ...p.gradientOverlay, angle: val } }))
                      }
                      testId="slider-gradient-angle"
                    />
                    <StyleSliderRow
                      label="Opacity"
                      value={stylesState.gradientOverlay.opacity}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, gradientOverlay: { ...p.gradientOverlay, opacity: val } }))
                      }
                      testId="slider-gradient-opacity"
                    />
                  </>
                )}

                {activeSection === 'patternOverlay' && (
                  <>
                    <div className={styles.paramRow}>
                      <label className={styles.paramLabel}>Blend Mode</label>
                      <BlendModeSelect
                        value={stylesState.patternOverlay.blendMode}
                        onChange={(val) =>
                          updateState((p) => ({ ...p, patternOverlay: { ...p.patternOverlay, blendMode: val } }))
                        }
                        testId="select-patternoverlay-blend-mode"
                      />
                    </div>
                    <div className={styles.paramRow}>
                      <label className={styles.paramLabel}>Pattern</label>
                      <select
                        value={stylesState.patternOverlay.pattern}
                        onChange={(e) =>
                          updateState((p) => ({ ...p, patternOverlay: { ...p.patternOverlay, pattern: e.target.value } }))
                        }
                        className={modalStyles.selectInput}
                        style={{ height: '30px' }}
                        data-testid="select-pattern-type"
                      >
                        <option value="dots">Dots</option>
                        <option value="lines">Diagonal Lines</option>
                        <option value="checkerboard">Checkerboard</option>
                        <option value="grid">Grid</option>
                      </select>
                    </div>
                    <StyleSliderRow
                      label="Scale"
                      min={25}
                      max={250}
                      unit="%"
                      value={stylesState.patternOverlay.scale}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, patternOverlay: { ...p.patternOverlay, scale: val } }))
                      }
                      testId="slider-pattern-scale"
                    />
                    <StyleSliderRow
                      label="Opacity"
                      value={stylesState.patternOverlay.opacity}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, patternOverlay: { ...p.patternOverlay, opacity: val } }))
                      }
                      testId="slider-pattern-opacity"
                    />
                  </>
                )}

                {activeSection === 'bevelEmboss' && (
                  <>
                    <div className={styles.paramRow}>
                      <label className={styles.paramLabel}>Style</label>
                      <select
                        value={stylesState.bevelEmboss.style}
                        onChange={(e) =>
                          updateState((p) => ({ ...p, bevelEmboss: { ...p.bevelEmboss, style: e.target.value } }))
                        }
                        className={modalStyles.selectInput}
                        style={{ height: '30px' }}
                        data-testid="select-bevelemboss-style"
                      >
                        <option value="inner-bevel">Inner Bevel</option>
                        <option value="outer-bevel">Outer Bevel</option>
                        <option value="emboss">Emboss</option>
                      </select>
                    </div>
                    <StyleSliderRow
                      label="Depth"
                      min={1}
                      max={500}
                      unit="%"
                      value={stylesState.bevelEmboss.depth}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, bevelEmboss: { ...p.bevelEmboss, depth: val } }))
                      }
                      testId="slider-bevelemboss-depth"
                    />
                    <StyleSliderRow
                      label="Size"
                      min={1}
                      max={50}
                      unit="px"
                      value={stylesState.bevelEmboss.size}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, bevelEmboss: { ...p.bevelEmboss, size: val } }))
                      }
                      testId="slider-bevelemboss-size"
                    />
                    <StyleAngleRow
                      sectionKey="bevelEmboss"
                      angle={stylesState.bevelEmboss.angle}
                      useGlobalLight={stylesState.bevelEmboss.useGlobalLight}
                      onChangeAngle={(deg) => updateAngle('bevelEmboss', deg)}
                      onToggleGlobalLight={(en) => toggleGlobalLight('bevelEmboss', en)}
                      sliderTestId="slider-bevelemboss-angle"
                    />
                  </>
                )}

                {activeSection === 'satin' && (
                  <>
                    <div className={styles.paramRow}>
                      <label className={styles.paramLabel}>Blend Mode</label>
                      <div className={styles.blendWithSwatch}>
                        <BlendModeSelect
                          value={stylesState.satin.blendMode}
                          onChange={(val) =>
                            updateState((p) => ({ ...p, satin: { ...p.satin, blendMode: val } }))
                          }
                          testId="select-satin-blend-mode"
                        />
                        <input
                          type="color"
                          value={stylesState.satin.color}
                          onChange={(e) =>
                            updateState((p) => ({ ...p, satin: { ...p.satin, color: e.target.value } }))
                          }
                          className={styles.colorSwatchInput}
                          title="Satin Color"
                          data-testid="color-satin"
                        />
                      </div>
                    </div>
                    <StyleSliderRow
                      label="Opacity"
                      value={stylesState.satin.opacity}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, satin: { ...p.satin, opacity: val } }))
                      }
                      testId="slider-satin-opacity"
                    />
                    <StyleAngleRow
                      sectionKey="satin"
                      angle={stylesState.satin.angle}
                      useGlobalLight={stylesState.satin.useGlobalLight}
                      onChangeAngle={(deg) => updateAngle('satin', deg)}
                      onToggleGlobalLight={(en) => toggleGlobalLight('satin', en)}
                      sliderTestId="slider-satin-angle"
                    />
                    <StyleSliderRow
                      label="Distance"
                      min={1}
                      max={50}
                      unit="px"
                      value={stylesState.satin.distance}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, satin: { ...p.satin, distance: val } }))
                      }
                      testId="slider-satin-distance"
                    />
                    <StyleSliderRow
                      label="Size"
                      min={1}
                      max={50}
                      unit="px"
                      value={stylesState.satin.size}
                      onChange={(val) =>
                        updateState((p) => ({ ...p, satin: { ...p.satin, size: val } }))
                      }
                      testId="slider-satin-size"
                    />
                  </>
                )}
              </div>

              <StylePreviewTile stylesState={stylesState} />
            </div>
          </div>
        </div>

        <ModalFooter
          leftContent={
            <button
              type="button"
              className={styles.resetStylesBtn}
              onClick={handleResetAll}
              data-testid="blending-reset-btn"
            >
              <RotateCcw size={13} />
              <span>Reset Styles</span>
            </button>
          }
        >
          <button
            type="button"
            className={modalStyles.btnSecondary}
            onClick={onClose}
            data-testid="blending-cancel-btn"
          >
            Cancel
          </button>
          <button
            type="button"
            className={modalStyles.btnPrimary}
            onClick={() => onApply(stylesState)}
            data-testid="blending-apply-btn"
          >
            <Check size={14} />
            <span>OK</span>
          </button>
        </ModalFooter>
      </div>
    </div>
  );
}

export default BlendingOptionsModal;

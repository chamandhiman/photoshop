import { useState, useRef, useMemo } from 'react';
import { Palette, Plus, Trash2, Check } from 'lucide-react';
import {
  modalStyles,
  ModalHeader,
  ModalFooter,
  AngleDial,
  useDraggableModal,
  useModalBehavior,
} from './ModalSystem';
import styles from './GradientEditorWindow.module.css';

/**
 * Format an array of stops into CSS gradient stop syntax
 */
export function buildStopsCss(stops, reverse = false) {
  if (!stops || stops.length === 0) return '#000000 0%, #ffffff 100%';
  const sorted = [...stops].sort((a, b) => a.offset - b.offset);
  const effective = reverse
    ? sorted.map((s, idx) => ({
        ...s,
        offset: 1 - sorted[sorted.length - 1 - idx].offset,
        color: sorted[sorted.length - 1 - idx].color,
      }))
    : sorted;

  return effective
    .map((s) => `${s.color} ${Math.round(s.offset * 100)}%`)
    .join(', ');
}

/**
 * Generate CSS gradient string according to gradient type, angle, reverse, and stops
 */
export function generateGradientCss(type = 'linear', angle = 90, stops = [], reverse = false) {
  const stopsCss = buildStopsCss(stops, reverse);

  switch (type) {
    case 'radial':
      return `radial-gradient(circle at center, ${stopsCss})`;
    case 'angle':
      return `conic-gradient(from ${angle}deg at 50% 50%, ${stopsCss})`;
    case 'reflected': {
      const sorted = [...stops].sort((a, b) => a.offset - b.offset);
      const base = reverse ? [...sorted].reverse() : sorted;
      const left = [...base].reverse().map((s) => `${s.color} ${Math.round((1 - s.offset) * 50)}%`);
      const right = base.map((s) => `${s.color} ${Math.round(50 + s.offset * 50)}%`);
      const reflectedStops = [...left, ...right].join(', ');
      return `linear-gradient(${angle}deg, ${reflectedStops})`;
    }
    case 'diamond':
      return `radial-gradient(ellipse at center, ${stopsCss})`;
    case 'linear':
    default:
      return `linear-gradient(${angle}deg, ${stopsCss})`;
  }
}

export function GradientEditorWindow({
  isOpen = false,
  onClose,
  gradientState,
  onChange,
  onApply,
  onCancel,
  foregroundColor = '#873bfa',
  backgroundColor = '#ffffff',
  initialPosition = null,
}) {
  const [activeStopId, setActiveStopId] = useState(null);
  const [customPresets, setCustomPresets] = useState([]);
  const trackRef = useRef(null);
  const colorInputRef = useRef(null);

  const { modalRef, position, dragHandleProps } = useDraggableModal({
    isOpen,
    defaultWidth: 390,
    defaultHeight: 430,
    initialPosition,
    persistKey: 'gradient-editor-modal',
  });

  useModalBehavior({
    isOpen,
    dialogRef: modalRef,
    trapFocus: false,
    preventEscapeClose: true,
    onEnter: onApply,
  });

  const builtInPresets = useMemo(
    () => [
      {
        id: 'preset-purple-pink',
        name: 'Purple Pink',
        stops: [
          { id: 'p0', offset: 0, color: '#873bfa' },
          { id: 'p1', offset: 1, color: '#ec4899' },
        ],
      },
      {
        id: 'preset-orange-yellow',
        name: 'Orange Yellow',
        stops: [
          { id: 'o0', offset: 0, color: '#ff512f' },
          { id: 'o1', offset: 1, color: '#f09819' },
        ],
      },
      {
        id: 'preset-rainbow',
        name: 'Rainbow',
        stops: [
          { id: 'r0', offset: 0, color: '#ef4444' },
          { id: 'r1', offset: 0.2, color: '#f59e0b' },
          { id: 'r2', offset: 0.4, color: '#10b981' },
          { id: 'r3', offset: 0.6, color: '#06b6d4' },
          { id: 'r4', offset: 0.8, color: '#3b82f6' },
          { id: 'r5', offset: 1, color: '#873bfa' },
        ],
      },
      {
        id: 'preset-pastel',
        name: 'Pastel Glow',
        stops: [
          { id: 'pa0', offset: 0, color: '#fbc2eb' },
          { id: 'pa1', offset: 1, color: '#a6c1ee' },
        ],
      },
      {
        id: 'preset-navy-blue',
        name: 'Deep Blue',
        stops: [
          { id: 'nb0', offset: 0, color: '#2563eb' },
          { id: 'nb1', offset: 1, color: '#1e3a8a' },
        ],
      },
      {
        id: 'preset-fg-bg',
        name: 'Foreground to Background',
        stops: [
          { id: 'fg0', offset: 0, color: foregroundColor || '#873bfa' },
          { id: 'bg1', offset: 1, color: backgroundColor || '#ffffff' },
        ],
      },
      {
        id: 'preset-fg-trans',
        name: 'Foreground to Transparent',
        stops: [
          { id: 'fgt0', offset: 0, color: foregroundColor || '#873bfa' },
          { id: 'fgt1', offset: 1, color: 'transparent' },
        ],
      },
    ],
    [foregroundColor, backgroundColor]
  );

  const allPresets = useMemo(() => [...builtInPresets, ...customPresets], [builtInPresets, customPresets]);

  const currentStops = gradientState?.stops || [
    { id: 'stop-0', offset: 0, color: '#873bfa' },
    { id: 'stop-1', offset: 1, color: '#ec4899' },
  ];

  const currentType = gradientState?.type || 'linear';
  const currentAngle = gradientState?.angle ?? 90;
  const currentReverse = Boolean(gradientState?.reverse);
  const currentOpacity = gradientState?.opacity ?? 100;
  const selectedStop = currentStops.find((s) => s.id === activeStopId) || currentStops[0];

  if (!isOpen) return null;

  const handleTrackClick = (e) => {
    if (e.target.closest('[data-stop-marker="true"]')) return;
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const rawOffset = (e.clientX - rect.left) / rect.width;
    const newOffset = Math.max(0, Math.min(1, Math.round(rawOffset * 100) / 100));

    const newStopId = 'stop_' + Date.now();
    const newStop = {
      id: newStopId,
      offset: newOffset,
      color: selectedStop?.color === 'transparent' ? '#873bfa' : (selectedStop?.color || '#ec4899'),
    };

    const nextStops = [...currentStops, newStop].sort((a, b) => a.offset - b.offset);
    setActiveStopId(newStopId);
    onChange?.({
      ...gradientState,
      stops: nextStops,
      presetId: null,
    });
  };

  const handleStopPointerDown = (e, stopId) => {
    e.stopPropagation();
    setActiveStopId(stopId);

    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return;

    const handleStopMove = (me) => {
      const cx = me.touches?.[0]?.clientX ?? me.clientX;
      const offset = Math.max(0, Math.min(1, (cx - rect.left) / rect.width));
      const rounded = Math.round(offset * 100) / 100;
      const nextStops = currentStops.map((s) => (s.id === stopId ? { ...s, offset: rounded } : s));
      onChange?.({
        ...gradientState,
        stops: nextStops,
      });
    };

    const handleStopUp = () => {
      window.removeEventListener('pointermove', handleStopMove);
      window.removeEventListener('pointerup', handleStopUp);
    };

    window.addEventListener('pointermove', handleStopMove);
    window.addEventListener('pointerup', handleStopUp);
  };

  const handleDeleteStop = () => {
    if (currentStops.length <= 2) return;
    const nextStops = currentStops.filter((s) => s.id !== selectedStop.id);
    setActiveStopId(nextStops[0]?.id || null);
    onChange?.({
      ...gradientState,
      stops: nextStops,
      presetId: null,
    });
  };

  const handleColorChange = (newColor) => {
    const nextStops = currentStops.map((s) => (s.id === selectedStop.id ? { ...s, color: newColor } : s));
    onChange?.({
      ...gradientState,
      stops: nextStops,
      presetId: null,
    });
  };

  const handleSelectPreset = (preset) => {
    onChange?.({
      ...gradientState,
      presetId: preset.id,
      stops: preset.stops.map((s, idx) => ({ ...s, id: `stop-${idx}-${Date.now()}` })),
    });
  };

  const handleAddCustomPreset = () => {
    const newPreset = {
      id: 'custom-' + Date.now(),
      name: `Preset ${customPresets.length + 1}`,
      stops: JSON.parse(JSON.stringify(currentStops)),
    };
    setCustomPresets((prev) => [...prev, newPreset]);
  };

  return (
    <div className={modalStyles.floatingLayer}>
      <div
        ref={modalRef}
        className={`${modalStyles.floatingCard} ${styles.gradientWindow}`}
        style={{ left: `${position.x}px`, top: `${position.y}px` }}
        data-testid="gradient-editor-window"
        role="dialog"
        aria-label="Gradient Editor"
      >
        <ModalHeader
          icon={Palette}
          title="Gradient Editor"
          subtitle="Click stop bar to add color stops"
          onClose={onCancel || onClose}
          closeTestId="gradient-editor-close-btn"
          dragHandleProps={dragHandleProps}
        />

        <div className={modalStyles.modalBody}>
          {/* Presets */}
          <div>
            <span className={modalStyles.fieldLabel}>Presets</span>
            <div className={styles.presetsRow} data-testid="gradient-presets-row">
              {allPresets.map((preset) => {
                const isSelected = gradientState?.presetId === preset.id;
                const swatchCss = `linear-gradient(90deg, ${buildStopsCss(preset.stops)})`;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`${styles.presetItem} ${isSelected ? styles.presetItemActive : ''}`}
                    style={{ background: swatchCss }}
                    onClick={() => handleSelectPreset(preset)}
                    title={preset.name}
                    data-testid={`gradient-preset-${preset.id}`}
                  />
                );
              })}
              <button
                type="button"
                className={styles.addPresetBtn}
                onClick={handleAddCustomPreset}
                title="Save current gradient as new preset"
                data-testid="btn-add-gradient-preset"
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

          {/* Gradient Bar Preview & Stops */}
          <div className={styles.gradientBarSection}>
            <div className={styles.checkerboardWrap}>
              <div
                className={styles.gradientBarPreview}
                style={{ background: `linear-gradient(90deg, ${buildStopsCss(currentStops, currentReverse)})` }}
              />
            </div>

            <div
              ref={trackRef}
              className={styles.stopTrack}
              onClick={handleTrackClick}
              title="Click track to add stop. Drag stops to reposition."
              data-testid="gradient-stop-track"
            >
              {currentStops.map((stop) => {
                const isSelected = stop.id === selectedStop.id;
                const leftPercent = `${stop.offset * 100}%`;
                return (
                  <div
                    key={stop.id}
                    className={`${styles.stopMarker} ${isSelected ? styles.stopMarkerSelected : ''}`}
                    style={{ left: leftPercent }}
                    data-stop-marker="true"
                    data-stop-id={stop.id}
                    onPointerDown={(e) => handleStopPointerDown(e, stop.id)}
                    onDoubleClick={() => colorInputRef.current?.click()}
                    title={`Stop at ${Math.round(stop.offset * 100)}%: ${stop.color}. Double-click to edit color.`}
                  >
                    <svg width="14" height="18" viewBox="0 0 14 18">
                      <polygon
                        points="7,0 14,5 14,18 0,18 0,5"
                        fill="#202239"
                        stroke={isSelected ? '#c084fc' : '#52577a'}
                        strokeWidth={isSelected ? '1.8' : '1.2'}
                      />
                      <rect
                        x="2.5"
                        y="6.5"
                        width="9"
                        height="9.5"
                        rx="1.5"
                        fill={stop.color === 'transparent' ? '#2c2f4a' : stop.color}
                      />
                    </svg>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Selected Stop Controls */}
          {selectedStop && (
            <div className={styles.activeStopDetails} data-testid="gradient-stop-details">
              <div className={styles.stopColorControl}>
                <span className={styles.stopLabel}>Color:</span>
                <button
                  type="button"
                  className={styles.stopColorSwatchBtn}
                  style={{
                    backgroundColor: selectedStop.color === 'transparent' ? 'transparent' : selectedStop.color,
                  }}
                  onClick={() => colorInputRef.current?.click()}
                  title="Change stop color"
                  data-testid="gradient-stop-color-swatch"
                />
                <input
                  ref={colorInputRef}
                  type="color"
                  value={selectedStop.color?.startsWith('#') ? selectedStop.color : '#873bfa'}
                  onChange={(e) => handleColorChange(e.target.value)}
                  className={styles.hiddenColorInput}
                  data-testid="gradient-stop-native-color-input"
                />
                <span className={styles.stopLocationBadge}>{Math.round(selectedStop.offset * 100)}%</span>
              </div>

              {currentStops.length > 2 && (
                <button
                  type="button"
                  className={styles.deleteStopBtn}
                  onClick={handleDeleteStop}
                  title="Delete selected stop"
                  data-testid="btn-delete-gradient-stop"
                >
                  <Trash2 size={12} />
                  <span>Delete</span>
                </button>
              )}
            </div>
          )}

          {/* Type Selector */}
          <div className={styles.formRow}>
            <label className={styles.fieldLabel} htmlFor="grad-type-select">
              Style
            </label>
            <select
              id="grad-type-select"
              className={modalStyles.selectInput}
              style={{ height: '30px' }}
              value={currentType}
              onChange={(e) => onChange?.({ ...gradientState, type: e.target.value })}
              data-testid="gradient-type-select"
            >
              <option value="linear">Linear</option>
              <option value="radial">Radial</option>
              <option value="angle">Angle</option>
              <option value="reflected">Reflected</option>
              <option value="diamond">Diamond</option>
            </select>
          </div>

          {/* Angle + Reverse */}
          <div className={styles.formRow}>
            <label className={styles.fieldLabel}>Angle</label>
            <div className={styles.angleControlRow}>
              <AngleDial
                value={currentAngle}
                onChange={(deg) => onChange?.({ ...gradientState, angle: deg })}
                dialTestId="gradient-angle-dial"
                inputTestId="gradient-angle-input"
              />
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  className={modalStyles.checkboxInput}
                  checked={currentReverse}
                  onChange={(e) => onChange?.({ ...gradientState, reverse: e.target.checked })}
                  data-testid="gradient-reverse-checkbox"
                />
                <span>Reverse</span>
              </label>
            </div>
          </div>

          {/* Opacity */}
          <div className={styles.formRow}>
            <label className={styles.fieldLabel}>Opacity</label>
            <div className={styles.sliderWrap}>
              <input
                type="range"
                min="0"
                max="100"
                value={currentOpacity}
                className={modalStyles.rangeInput}
                onChange={(e) => onChange?.({ ...gradientState, opacity: parseInt(e.target.value, 10) })}
                data-testid="gradient-opacity-slider"
              />
              <span className={styles.opacityValue}>{currentOpacity}%</span>
            </div>
          </div>
        </div>

        <ModalFooter>
          <button
            type="button"
            className={modalStyles.btnSecondary}
            onClick={onCancel}
            data-testid="gradient-cancel-btn"
          >
            Cancel
          </button>
          <button
            type="button"
            className={modalStyles.btnPrimary}
            onClick={onApply}
            data-testid="gradient-apply-btn"
          >
            <Check size={14} />
            <span>Apply</span>
          </button>
        </ModalFooter>
      </div>
    </div>
  );
}

export default GradientEditorWindow;

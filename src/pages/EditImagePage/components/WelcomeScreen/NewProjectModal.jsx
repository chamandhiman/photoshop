import { useState, useEffect, useRef, useMemo } from 'react';
import {
  FilePlus2,
  Sparkles,
  Clock,
  Heart,
  Printer,
  Globe,
  Smartphone,
  LayoutGrid,
  Link2,
  Unlink2,
  Check,
  ChevronDown,
  Square,
} from 'lucide-react';
import { modalStyles, ModalHeader, ModalFooter, useModalBehavior } from '../ModalSystem';
import styles from './NewProjectModal.module.css';

const RECENT_STORAGE_KEY = 'ps_studio_recent_presets_v1';

const QUICK_DIMENSIONS = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000].map((size) => ({
  size,
  label: `${size} × ${size} px`,
}));

const CATEGORIES = [
  { id: 'custom', label: 'Custom', icon: Sparkles },
  { id: 'recent', label: 'Recent', icon: Clock },
  { id: 'social', label: 'Social Media', icon: Heart },
  { id: 'print', label: 'Print', icon: Printer },
  { id: 'web', label: 'Web', icon: Globe },
  { id: 'mobile', label: 'Mobile', icon: Smartphone },
  { id: 'presets', label: 'Preset Sizes', icon: LayoutGrid },
];

const CATEGORY_PRESETS = {
  social: [
    { id: 'ig-post', label: 'Instagram Post', w: 1080, h: 1080, unit: 'px', dpi: 72 },
    { id: 'ig-story', label: 'Instagram Story', w: 1080, h: 1920, unit: 'px', dpi: 72 },
    { id: 'yt-thumb', label: 'YouTube Thumbnail', w: 1280, h: 720, unit: 'px', dpi: 72 },
    { id: 'fb-cover', label: 'Facebook Cover', w: 1640, h: 664, unit: 'px', dpi: 72 },
    { id: 'x-header', label: 'X / Banner', w: 1500, h: 500, unit: 'px', dpi: 72 },
  ],
  print: [
    { id: 'a4-300', label: 'A4 Print', w: 2480, h: 3508, unit: 'px', dpi: 300 },
    { id: 'letter-300', label: 'US Letter', w: 2550, h: 3300, unit: 'px', dpi: 300 },
    { id: 'a5-300', label: 'A5 Flyer', w: 1748, h: 2480, unit: 'px', dpi: 300 },
    { id: 'biz-card', label: 'Business Card', w: 1050, h: 600, unit: 'px', dpi: 300 },
  ],
  web: [
    { id: 'fhd-1080', label: 'Full HD (16:9)', w: 1920, h: 1080, unit: 'px', dpi: 72 },
    { id: 'web-hero', label: 'Web Hero', w: 1440, h: 900, unit: 'px', dpi: 72 },
    { id: 'og-card', label: 'Open Graph', w: 1200, h: 630, unit: 'px', dpi: 72 },
    { id: 'uhd-4k', label: '4K UHD', w: 3840, h: 2160, unit: 'px', dpi: 72 },
  ],
  mobile: [
    { id: 'iphone-15', label: 'iPhone 15 Pro', w: 1179, h: 2556, unit: 'px', dpi: 300 },
    { id: 'mobile-ui', label: 'Mobile Frame', w: 390, h: 844, unit: 'px', dpi: 72 },
    { id: 'android-fhd', label: 'Android FHD+', w: 1080, h: 2400, unit: 'px', dpi: 300 },
    { id: 'ipad-pro', label: 'Tablet Pro', w: 2048, h: 2732, unit: 'px', dpi: 150 },
  ],
  presets: [
    { id: 'square-1080', label: 'Square 1080', w: 1080, h: 1080, unit: 'px', dpi: 72 },
    { id: 'hd-1920', label: 'HD 1920×1080', w: 1920, h: 1080, unit: 'px', dpi: 72 },
    { id: 'photo-4x6', label: 'Photo 6×4', w: 1800, h: 1200, unit: 'px', dpi: 300 },
    { id: 'portrait-4x5', label: 'Portrait 4:5', w: 1080, h: 1350, unit: 'px', dpi: 72 },
  ],
};

function pxToUnit(px, unit, dpi = 72) {
  const num = Number(px) || 0;
  if (unit === 'in') return Number((num / dpi).toFixed(2));
  if (unit === 'cm') return Number(((num / dpi) * 2.54).toFixed(2));
  if (unit === 'mm') return Number(((num / dpi) * 25.4).toFixed(1));
  return Math.round(num);
}

function unitToPx(val, unit, dpi = 72) {
  const num = parseFloat(val);
  if (!Number.isFinite(num) || num <= 0) return 0;
  if (unit === 'in') return Math.round(num * dpi);
  if (unit === 'cm') return Math.round((num / 2.54) * dpi);
  if (unit === 'mm') return Math.round((num / 25.4) * dpi);
  return Math.round(num);
}

function loadRecentPresets() {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveRecentPreset(entry) {
  try {
    const cur = loadRecentPresets().filter(
      (item) => !(item.w === entry.w && item.h === entry.h && item.dpi === entry.dpi)
    );
    const next = [entry, ...cur].slice(0, 8);
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function NewProjectModal({ isOpen, onClose, onCreate, initialPreset = null }) {
  const dialogRef = useRef(null);
  const nameInputRef = useRef(null);
  const colorInputRef = useRef(null);
  const quickDropdownRef = useRef(null);

  const [activeCategory, setActiveCategory] = useState('custom');
  const [selectedPresetId, setSelectedPresetId] = useState(null);
  const [selectedQuickSize, setSelectedQuickSize] = useState(500);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [hasManualName, setHasManualName] = useState(false);
  const [name, setName] = useState('Square 500');
  const [widthInput, setWidthInput] = useState('500');
  const [heightInput, setHeightInput] = useState('500');
  const [unit, setUnit] = useState('px');
  const [dpi, setDpi] = useState(72);
  const [lockAspect, setLockAspect] = useState(false);
  const [aspectRatio, setAspectRatio] = useState(1);
  const [bgType, setBgType] = useState('white');
  const [customColor, setCustomColor] = useState('#17192b');
  const [recentPresets, setRecentPresets] = useState(() => loadRecentPresets());

  useEffect(() => {
    if (!isOpen) return;
    setRecentPresets(loadRecentPresets());
    const initW = initialPreset?.width || 500;
    const initH = initialPreset?.height || 500;
    const matchedInitQuick =
      initW === initH && QUICK_DIMENSIONS.some((q) => q.size === initW) ? initW : null;
    const initName = initialPreset?.name || (matchedInitQuick ? `Square ${matchedInitQuick}` : 'Square 500');
    setActiveCategory('custom');
    setSelectedPresetId(null);
    setSelectedQuickSize(matchedInitQuick);
    setQuickMenuOpen(false);
    setHasManualName(Boolean(initialPreset?.name));
    setName(initName);
    setUnit('px');
    setDpi(initialPreset?.dpi || 72);
    setWidthInput(String(initW));
    setHeightInput(String(initH));
    setLockAspect(false);
    setAspectRatio(initH > 0 ? initW / initH : 1);
    setBgType(initialPreset?.isTransparent ? 'transparent' : 'white');
    setCustomColor('#17192b');

    const t = setTimeout(() => {
      nameInputRef.current?.focus();
      nameInputRef.current?.select?.();
    }, 30);
    return () => clearTimeout(t);
  }, [isOpen, initialPreset]);

  useEffect(() => {
    if (!quickMenuOpen) return;
    const handleOutsideClick = (e) => {
      if (quickDropdownRef.current && !quickDropdownRef.current.contains(e.target)) {
        setQuickMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [quickMenuOpen]);

  const widthPx = unitToPx(widthInput, unit, dpi);
  const heightPx = unitToPx(heightInput, unit, dpi);
  const isValidDimensions = widthPx >= 1 && widthPx <= 16384 && heightPx >= 1 && heightPx <= 16384;

  const activeQuickSize = useMemo(() => {
    if (unit === 'px') {
      const exact = QUICK_DIMENSIONS.find((q) => q.size === widthPx && q.size === heightPx);
      return exact ? exact.size : null;
    }
    if (selectedQuickSize !== null) {
      const expectedUnitVal = String(pxToUnit(selectedQuickSize, unit, dpi));
      if (widthInput === expectedUnitVal && heightInput === expectedUnitVal) {
        return selectedQuickSize;
      }
    }
    const exact = QUICK_DIMENSIONS.find((q) => q.size === widthPx && q.size === heightPx);
    return exact ? exact.size : null;
  }, [unit, widthPx, heightPx, selectedQuickSize, widthInput, heightInput, dpi]);

  const submitForm = () => {
    if (!isValidDimensions) return;
    const trimmedName = name.trim() || 'Square 500';
    const isTransparent = bgType === 'transparent';
    const finalBgColor =
      bgType === 'white'
        ? '#FFFFFF'
        : bgType === 'black'
          ? '#000000'
          : isTransparent
            ? 'transparent'
            : customColor;

    saveRecentPreset({
      id: `recent-${widthPx}x${heightPx}-${dpi}`,
      label: `${widthPx} × ${heightPx}`,
      w: widthPx,
      h: heightPx,
      unit: 'px',
      dpi,
    });

    onCreate?.({
      name: trimmedName,
      width: widthPx,
      height: heightPx,
      bgColor: finalBgColor,
      isTransparent,
      dpi,
      unit,
    });
  };

  useModalBehavior({
    isOpen,
    dialogRef,
    trapFocus: true,
    preventEscapeClose: true,
    onEnter: submitForm,
  });

  const visiblePresets = useMemo(() => {
    if (activeCategory === 'recent') return recentPresets;
    if (activeCategory === 'custom') return CATEGORY_PRESETS.presets;
    return CATEGORY_PRESETS[activeCategory] || [];
  }, [activeCategory, recentPresets]);

  if (!isOpen) return null;

  const handleWidthChange = (rawVal) => {
    setWidthInput(rawVal);
    setSelectedPresetId(null);
    setSelectedQuickSize(null);
    if (lockAspect && aspectRatio > 0) {
      const n = parseFloat(rawVal);
      if (Number.isFinite(n) && n > 0) {
        const nextH = n / aspectRatio;
        setHeightInput(unit === 'px' ? String(Math.max(1, Math.round(nextH))) : String(Number(nextH.toFixed(2))));
      }
    }
  };

  const handleHeightChange = (rawVal) => {
    setHeightInput(rawVal);
    setSelectedPresetId(null);
    setSelectedQuickSize(null);
    if (lockAspect && aspectRatio > 0) {
      const n = parseFloat(rawVal);
      if (Number.isFinite(n) && n > 0) {
        const nextW = n * aspectRatio;
        setWidthInput(unit === 'px' ? String(Math.max(1, Math.round(nextW))) : String(Number(nextW.toFixed(2))));
      }
    }
  };

  const handleToggleLock = () => {
    setLockAspect((prev) => {
      const next = !prev;
      if (next) {
        const w = parseFloat(widthInput);
        const h = parseFloat(heightInput);
        if (w > 0 && h > 0) {
          setAspectRatio(w / h);
        }
      }
      return next;
    });
  };

  const handleUnitChange = (nextUnit) => {
    const curWpx = unitToPx(widthInput, unit, dpi) || 500;
    const curHpx = unitToPx(heightInput, unit, dpi) || 500;
    setUnit(nextUnit);
    setWidthInput(String(pxToUnit(curWpx, nextUnit, dpi)));
    setHeightInput(String(pxToUnit(curHpx, nextUnit, dpi)));
  };

  const handleSelectQuickDimension = (size) => {
    setSelectedQuickSize(size);
    setSelectedPresetId(null);
    setQuickMenuOpen(false);
    setWidthInput(String(pxToUnit(size, unit, dpi)));
    setHeightInput(String(pxToUnit(size, unit, dpi)));
    setAspectRatio(1);
    if (!hasManualName) {
      setName(`Square ${size}`);
    }
  };

  const handleSelectPreset = (preset) => {
    setSelectedPresetId(preset.id);
    setSelectedQuickSize(null);
    const nextDpi = preset.dpi || 72;
    setDpi(nextDpi);
    setWidthInput(String(pxToUnit(preset.w, unit, nextDpi)));
    setHeightInput(String(pxToUnit(preset.h, unit, nextDpi)));
    setAspectRatio(preset.h > 0 ? preset.w / preset.h : 1);
    if (!hasManualName || !name || name.startsWith('Untitled')) {
      setName(preset.label || 'Square 500');
    }
  };

  return (
    <div
      className={modalStyles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-project-modal-title"
      data-testid="new-project-modal"
    >
      <div
        ref={dialogRef}
        className={`${modalStyles.modalCard} ${styles.newProjectCard}`}
        onClick={(e) => e.stopPropagation()}
      >
        <ModalHeader
          icon={FilePlus2}
          title="New Project"
          titleId="new-project-modal-title"
          onClose={onClose}
          closeTestId="new-project-close-btn"
        />

        <form
          className={styles.formWrapper}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            submitForm();
          }}
        >
          <div className={styles.splitBody}>
            {/* Left Category Sidebar */}
            <aside className={styles.categorySidebar} aria-label="Preset categories">
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className={`${styles.categoryBtn} ${isActive ? styles.categoryBtnActive : ''}`}
                    onClick={() => {
                      setActiveCategory(cat.id);
                      setQuickMenuOpen(false);
                    }}
                    data-testid={`new-project-cat-${cat.id}`}
                  >
                    <Icon size={14} aria-hidden="true" />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </aside>

            {/* Right Main Form & Contextual Presets */}
            <div className={styles.mainContent}>
              {/* Document Name */}
              <div className={styles.fieldRow}>
                <label className={modalStyles.fieldLabel} htmlFor="new-proj-name">
                  Document Name
                </label>
                <input
                  id="new-proj-name"
                  ref={nameInputRef}
                  type="text"
                  className={modalStyles.textInput}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setHasManualName(true);
                  }}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder="Square 500"
                  data-testid="input-doc-name"
                />
              </div>

              {activeCategory === 'custom' ? (
                <div className={styles.customTwoCol}>
                  {/* Left Column: Quick Dimensions Dropdown */}
                  <div className={styles.quickDimsCol} ref={quickDropdownRef}>
                    <label className={modalStyles.fieldLabel} id="quick-dims-label">
                      Quick Dimensions
                    </label>
                    <div className={styles.quickDropdownWrap}>
                      <button
                        type="button"
                        className={`${styles.quickDropdownTrigger} ${quickMenuOpen ? styles.quickDropdownTriggerOpen : ''}`}
                        onClick={() => setQuickMenuOpen((prev) => !prev)}
                        aria-haspopup="listbox"
                        aria-expanded={quickMenuOpen}
                        aria-labelledby="quick-dims-label"
                        data-testid="quick-dimensions-dropdown"
                      >
                        <span className={styles.quickTriggerLeft}>
                          <Square size={14} className={styles.quickSquareIcon} aria-hidden="true" />
                          <span>
                            {activeQuickSize ? `${activeQuickSize} × ${activeQuickSize} px` : 'Custom'}
                          </span>
                        </span>
                        <ChevronDown
                          size={15}
                          className={`${styles.quickChevron} ${quickMenuOpen ? styles.quickChevronOpen : ''}`}
                          aria-hidden="true"
                        />
                      </button>

                      {quickMenuOpen && (
                        <div
                          className={styles.quickDropdownMenu}
                          role="listbox"
                          aria-labelledby="quick-dims-label"
                          data-testid="quick-dimensions-menu"
                        >
                          {QUICK_DIMENSIONS.map((item) => {
                            const isSelected = activeQuickSize === item.size;
                            return (
                              <button
                                key={item.size}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                className={`${styles.quickDropdownOption} ${isSelected ? styles.quickDropdownOptionActive : ''}`}
                                onClick={() => handleSelectQuickDimension(item.size)}
                                data-testid={`quick-dim-option-${item.size}`}
                              >
                                <span>{item.label}</span>
                                {isSelected && <Check size={14} aria-hidden="true" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Column: Canvas Dimensions, Unit, DPI, Background */}
                  <div className={styles.customRightCol}>
                    {/* Canvas Dimensions */}
                    <div className={styles.fieldRow}>
                      <label className={modalStyles.fieldLabel}>Canvas Dimensions</label>
                      <div className={styles.dimsGridCompact}>
                        <div>
                          <span className={styles.subLabel}>Width</span>
                          <div className={modalStyles.inputWithSuffix}>
                            <input
                              type="number"
                              step={unit === 'px' ? '1' : 'any'}
                              min={unit === 'px' ? '1' : '0.01'}
                              max="16384"
                              value={widthInput}
                              onChange={(e) => handleWidthChange(e.target.value)}
                              onKeyDown={(e) => e.stopPropagation()}
                              className={modalStyles.numberInput}
                              data-testid="input-canvas-width"
                            />
                            <span className={modalStyles.inputSuffix}>{unit}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          className={`${styles.lockBtn} ${lockAspect ? styles.lockBtnActive : ''}`}
                          onClick={handleToggleLock}
                          title={lockAspect ? 'Unlock Aspect Ratio' : 'Lock Aspect Ratio'}
                          aria-label="Toggle Aspect Ratio Lock"
                          aria-pressed={lockAspect}
                          data-testid="btn-lock-aspect"
                        >
                          {lockAspect ? <Link2 size={14} /> : <Unlink2 size={14} />}
                        </button>

                        <div>
                          <span className={styles.subLabel}>Height</span>
                          <div className={modalStyles.inputWithSuffix}>
                            <input
                              type="number"
                              step={unit === 'px' ? '1' : 'any'}
                              min={unit === 'px' ? '1' : '0.01'}
                              max="16384"
                              value={heightInput}
                              onChange={(e) => handleHeightChange(e.target.value)}
                              onKeyDown={(e) => e.stopPropagation()}
                              className={modalStyles.numberInput}
                              data-testid="input-canvas-height"
                            />
                            <span className={modalStyles.inputSuffix}>{unit}</span>
                          </div>
                        </div>
                      </div>
                      {!isValidDimensions && (
                        <p className={styles.validationText}>
                          Canvas dimensions must be between 1 and 16,384 pixels.
                        </p>
                      )}
                    </div>

                    {/* Unit */}
                    <div className={styles.fieldRow}>
                      <label className={modalStyles.fieldLabel} htmlFor="new-proj-unit-custom">
                        Unit
                      </label>
                      <select
                        id="new-proj-unit-custom"
                        className={modalStyles.selectInput}
                        value={unit}
                        onChange={(e) => handleUnitChange(e.target.value)}
                        data-testid="select-canvas-unit"
                      >
                        <option value="px">Pixels (px)</option>
                        <option value="in">Inches (in)</option>
                        <option value="cm">Centimeters (cm)</option>
                        <option value="mm">Millimeters (mm)</option>
                      </select>
                    </div>

                    {/* Resolution (DPI) */}
                    <div className={styles.fieldRow}>
                      <label className={modalStyles.fieldLabel} htmlFor="new-proj-dpi">
                        Resolution (DPI)
                      </label>
                      <div className={styles.dpiRow}>
                        <select
                          id="new-proj-dpi"
                          className={modalStyles.selectInput}
                          value={dpi}
                          onChange={(e) => setDpi(Number(e.target.value))}
                          data-testid="select-canvas-dpi"
                        >
                          <option value={72}>72 DPI (Screen/Web)</option>
                          <option value={150}>150 DPI (Medium Print)</option>
                          <option value={300}>300 DPI (High-Res Print)</option>
                        </select>
                        <div className={styles.dpiQuickChips}>
                          {[72, 150, 300].map((val) => (
                            <button
                              key={val}
                              type="button"
                              className={`${styles.dpiChip} ${dpi === val ? styles.dpiChipActive : ''}`}
                              onClick={() => setDpi(val)}
                              data-testid={`dpi-chip-${val}`}
                            >
                              {val}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Background Fill */}
                    <div className={styles.fieldRow}>
                      <label className={modalStyles.fieldLabel}>Background Fill</label>
                      <div className={styles.bgOptionsRow}>
                        <button
                          type="button"
                          className={`${styles.bgOptionBtn} ${bgType === 'white' ? styles.bgOptionBtnActive : ''}`}
                          onClick={() => setBgType('white')}
                          data-testid="bg-option-white"
                        >
                          <span className={`${styles.bgSwatch} ${styles.swatchWhite}`} aria-hidden="true" />
                          <span>White</span>
                        </button>

                        <button
                          type="button"
                          className={`${styles.bgOptionBtn} ${bgType === 'transparent' ? styles.bgOptionBtnActive : ''}`}
                          onClick={() => setBgType('transparent')}
                          data-testid="bg-option-transparent"
                        >
                          <span className={`${styles.bgSwatch} ${styles.swatchTransparent}`} aria-hidden="true" />
                          <span>Transparent</span>
                        </button>

                        <button
                          type="button"
                          className={`${styles.bgOptionBtn} ${bgType === 'custom' ? styles.bgOptionBtnActive : ''}`}
                          onClick={() => {
                            setBgType('custom');
                            colorInputRef.current?.click();
                          }}
                          data-testid="bg-option-custom"
                        >
                          <span
                            className={styles.bgSwatch}
                            style={{ backgroundColor: customColor }}
                            aria-hidden="true"
                          />
                          <span>Custom Color</span>
                        </button>

                        <input
                          ref={colorInputRef}
                          type="color"
                          value={customColor}
                          onChange={(e) => {
                            setCustomColor(e.target.value);
                            setBgType('custom');
                          }}
                          className={styles.hiddenColorInput}
                          aria-label="Custom background color"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {/* Contextual Preset Chips (Recent, Social Media, Print, Web, Mobile, Preset Sizes) */}
                  <div className={styles.presetStripWrap}>
                    <div className={styles.presetStripHeader}>
                      <span>
                        {CATEGORIES.find((c) => c.id === activeCategory)?.label || 'Presets'} Presets
                      </span>
                      {isValidDimensions && (
                        <span className={styles.pxReadout}>
                          {widthPx} × {heightPx} px
                        </span>
                      )}
                    </div>
                    {visiblePresets.length === 0 ? (
                      <div className={styles.emptyRecentHint}>
                        Create a project to save its size under Recent.
                      </div>
                    ) : (
                      <div className={styles.presetChipsGrid}>
                        {visiblePresets.map((p) => {
                          const isSel = selectedPresetId === p.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              className={`${styles.presetChip} ${isSel ? styles.presetChipActive : ''}`}
                              onClick={() => handleSelectPreset(p)}
                              data-testid={`preset-chip-${p.id}`}
                            >
                              <span className={styles.presetChipTitle}>{p.label}</span>
                              <span className={styles.presetChipDims}>
                                {p.w} × {p.h}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Canvas Dimensions */}
                  <div className={styles.fieldRow}>
                    <label className={modalStyles.fieldLabel}>Canvas Dimensions</label>
                    <div className={styles.dimsGrid}>
                      <div>
                        <span className={styles.subLabel}>Width</span>
                        <div className={modalStyles.inputWithSuffix}>
                          <input
                            type="number"
                            step={unit === 'px' ? '1' : 'any'}
                            min={unit === 'px' ? '1' : '0.01'}
                            max="16384"
                            value={widthInput}
                            onChange={(e) => handleWidthChange(e.target.value)}
                            onKeyDown={(e) => e.stopPropagation()}
                            className={modalStyles.numberInput}
                            data-testid="input-canvas-width"
                          />
                          <span className={modalStyles.inputSuffix}>{unit}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        className={`${styles.lockBtn} ${lockAspect ? styles.lockBtnActive : ''}`}
                        onClick={handleToggleLock}
                        title={lockAspect ? 'Unlock Aspect Ratio' : 'Lock Aspect Ratio'}
                        aria-label="Toggle Aspect Ratio Lock"
                        aria-pressed={lockAspect}
                        data-testid="btn-lock-aspect"
                      >
                        {lockAspect ? <Link2 size={14} /> : <Unlink2 size={14} />}
                      </button>

                      <div>
                        <span className={styles.subLabel}>Height</span>
                        <div className={modalStyles.inputWithSuffix}>
                          <input
                            type="number"
                            step={unit === 'px' ? '1' : 'any'}
                            min={unit === 'px' ? '1' : '0.01'}
                            max="16384"
                            value={heightInput}
                            onChange={(e) => handleHeightChange(e.target.value)}
                            onKeyDown={(e) => e.stopPropagation()}
                            className={modalStyles.numberInput}
                            data-testid="input-canvas-height"
                          />
                          <span className={modalStyles.inputSuffix}>{unit}</span>
                        </div>
                      </div>

                      <div>
                        <span className={styles.subLabel}>Unit</span>
                        <select
                          className={modalStyles.selectInput}
                          value={unit}
                          onChange={(e) => handleUnitChange(e.target.value)}
                          data-testid="select-canvas-unit"
                        >
                          <option value="px">Pixels (px)</option>
                          <option value="in">Inches (in)</option>
                          <option value="cm">Centimeters (cm)</option>
                          <option value="mm">Millimeters (mm)</option>
                        </select>
                      </div>
                    </div>
                    {!isValidDimensions && (
                      <p className={styles.validationText}>
                        Canvas dimensions must be between 1 and 16,384 pixels.
                      </p>
                    )}
                  </div>

                  {/* Resolution (DPI) */}
                  <div className={styles.fieldRow}>
                    <label className={modalStyles.fieldLabel} htmlFor="new-proj-dpi">
                      Resolution (DPI)
                    </label>
                    <div className={styles.dpiRow}>
                      <select
                        id="new-proj-dpi"
                        className={modalStyles.selectInput}
                        value={dpi}
                        onChange={(e) => setDpi(Number(e.target.value))}
                        data-testid="select-canvas-dpi"
                      >
                        <option value={72}>72 DPI (Screen/Web)</option>
                        <option value={150}>150 DPI (Medium Print)</option>
                        <option value={300}>300 DPI (High-Res Print)</option>
                      </select>
                      <div className={styles.dpiQuickChips}>
                        {[72, 150, 300].map((val) => (
                          <button
                            key={val}
                            type="button"
                            className={`${styles.dpiChip} ${dpi === val ? styles.dpiChipActive : ''}`}
                            onClick={() => setDpi(val)}
                            data-testid={`dpi-chip-${val}`}
                          >
                            {val}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Background Fill */}
                  <div className={styles.fieldRow}>
                    <label className={modalStyles.fieldLabel}>Background Fill</label>
                    <div className={styles.bgOptionsRow}>
                      <button
                        type="button"
                        className={`${styles.bgOptionBtn} ${bgType === 'white' ? styles.bgOptionBtnActive : ''}`}
                        onClick={() => setBgType('white')}
                        data-testid="bg-option-white"
                      >
                        <span className={`${styles.bgSwatch} ${styles.swatchWhite}`} aria-hidden="true" />
                        <span>White</span>
                      </button>

                      <button
                        type="button"
                        className={`${styles.bgOptionBtn} ${bgType === 'transparent' ? styles.bgOptionBtnActive : ''}`}
                        onClick={() => setBgType('transparent')}
                        data-testid="bg-option-transparent"
                      >
                        <span className={`${styles.bgSwatch} ${styles.swatchTransparent}`} aria-hidden="true" />
                        <span>Transparent</span>
                      </button>

                      <button
                        type="button"
                        className={`${styles.bgOptionBtn} ${bgType === 'custom' ? styles.bgOptionBtnActive : ''}`}
                        onClick={() => {
                          setBgType('custom');
                          colorInputRef.current?.click();
                        }}
                        data-testid="bg-option-custom"
                      >
                        <span
                          className={styles.bgSwatch}
                          style={{ backgroundColor: customColor }}
                          aria-hidden="true"
                        />
                        <span>Custom Color</span>
                      </button>

                      <input
                        ref={colorInputRef}
                        type="color"
                        value={customColor}
                        onChange={(e) => {
                          setCustomColor(e.target.value);
                          setBgType('custom');
                        }}
                        className={styles.hiddenColorInput}
                        aria-label="Custom background color"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          <ModalFooter
            leftContent={
              bgType === 'custom' ? (
                <span className={styles.customHexReadout}>Fill: {customColor.toUpperCase()}</span>
              ) : null
            }
          >
            <button
              type="button"
              className={modalStyles.btnSecondary}
              onClick={onClose}
              data-testid="new-project-cancel-btn"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={modalStyles.btnPrimary}
              disabled={!isValidDimensions}
              data-testid="new-project-submit-btn"
            >
              <Check size={14} />
              <span>Create Project</span>
            </button>
          </ModalFooter>
        </form>
      </div>
    </div>
  );
}

export default NewProjectModal;

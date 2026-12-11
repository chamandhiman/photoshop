import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ChevronRight,
  ChevronLeft,
  FileText,
  Scissors,
  MousePointer,
  Eye,
  Sliders,
  Layers,
  Type,
  Sparkles,
  HelpCircle,
  ZoomIn,
  ZoomOut,
  Maximize,
  Maximize2,
  Minimize2,
  Hand,
  Moon,
  Sun,
  ImagePlus,
  Download,
  Undo2,
  Redo2,
  Plus,
  Square,
  FolderOpen,
  Save,
  Copy,
  Clipboard,
  Trash2,
  RotateCw,
  RotateCcw,
  Crop,
  Scaling,
  Palette,
  Info,
  Files,
  Check,
} from 'lucide-react';
import { FILTER_ITEMS } from './EditorTopBar';
import styles from './MobileEditorMenus.module.css';

const ROOT_MENUS = [
  { id: 'file', label: 'File', icon: FileText },
  { id: 'edit', label: 'Edit', icon: Scissors },
  { id: 'image', label: 'Image', icon: Sliders },
  { id: 'layer', label: 'Layer', icon: Layers },
  { id: 'select', label: 'Select', icon: MousePointer },
  { id: 'filters', label: 'Filter', icon: Sparkles },
  { id: 'view', label: 'View', icon: Eye },
  { id: 'window', label: 'Window', icon: Square },
  { id: 'more', label: 'More', icon: HelpCircle },
];

export function MobileHamburgerMenu({
  isOpen,
  onClose,
  hasImage,
  canUndo,
  canRedo,
  canCopy,
  canPaste,
  canReset,
  activeSelection,
  selectedLayerId,
  selectedLayerIds = [],
  isCurrentLayerClipped,
  showRulers,
  showGuides,
  zoom,
  onNewBlankCanvas,
  onTriggerUpload,
  onOpenFile,
  onSaveProject,
  onSaveProjectAs,
  onExportPsd,
  onExportTemplateJson,
  onOpenExportAs,
  onAddImageLayer,
  onDownload,
  onResetOriginal,
  onCloseDocument,
  onUndo,
  onRedo,
  onCut,
  onCopy,
  onCopyMerged,
  onPaste,
  onFreeTransform,
  onRotate90CW,
  onRotate90CCW,
  onRotate180,
  onFlipH,
  onFlipV,
  onSelectAll,
  onDeselect,
  onInvertSelection,
  onDeleteSelectedPixels,
  onConvertSelectionToMask,
  onSelectAllLayers,
  onDeselectLayers,
  onZoomChange,
  onFitScreen,
  onToggleRulers,
  onToggleGuides,
  onImageResolution,
  onCanvasBackground,
  onFlipCanvasH,
  onFlipCanvasV,
  onFitCanvasToContent,
  onTrimTransparent,
  onTrimWhite,
  onTrimTopLeft,
  onCropToSelection,
  onCropToDocumentBounds,
  onOpenAdjustment,
  onShowImageInfo,
  onDuplicateDocument,
  onAddBlankLayer,
  onAddTextLayer,
  onAddShapeLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onGroupSelected,
  onUngroup,
  onBringToFront,
  onMoveUp,
  onMoveDown,
  onSendToBack,
  onToggleClippingMask,
  onAddLayerMask,
  onOpenBlendingOptions,
  onMergeLayers,
  onFlattenImage,
  onToolSelect,
  onOpenFilter,
  onOpenShortcutsModal,
  onSelectSidePanelTab,
  onToggleAssets,
  onOpenInfoPage,
}) {
  const [activeSubmenu, setActiveSubmenu] = useState(null);
  const [renderedSubmenu, setRenderedSubmenu] = useState(null);
  const submenuPanelRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      setActiveSubmenu(null);
      setRenderedSubmenu(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const openSubmenu = (menuId) => {
    setRenderedSubmenu(menuId);
    setActiveSubmenu(menuId);
    if (submenuPanelRef.current) {
      submenuPanelRef.current.scrollTop = 0;
    }
  };

  const runCmd = (fn) => {
    fn?.();
    onClose?.();
  };

  const getSubmenuItems = (menuId) => {
    switch (menuId) {
      case 'file':
        return [
          { id: 'new', label: 'New Project...', icon: Plus, action: onNewBlankCanvas },
          { id: 'open', label: 'Open Image...', icon: FolderOpen, action: onOpenFile || onTriggerUpload },
          { id: 'add-image', label: 'Add Image Layer...', icon: ImagePlus, disabled: !hasImage, action: onAddImageLayer },
          { divider: true },
          { id: 'save', label: 'Save Project (.ics)', icon: Save, disabled: !hasImage, action: onSaveProject },
          { id: 'save-as', label: 'Save Project As...', icon: Save, disabled: !hasImage, action: onSaveProjectAs },
          { id: 'export-as', label: 'Export As (PNG/JPG/WEBP)...', icon: Download, disabled: !hasImage, action: onOpenExportAs },
          { id: 'export-psd', label: 'Export as PSD', icon: Files, disabled: !hasImage, action: onExportPsd },
          { id: 'export-template-json', label: 'Export as Template JSON', icon: FileText, disabled: !hasImage, action: onExportTemplateJson },
          { id: 'download', label: 'Quick Download PNG', icon: Download, disabled: !hasImage, action: () => onDownload?.('image/png') },
          { divider: true },
          { id: 'reset', label: 'Revert to Original', icon: RotateCcw, disabled: !hasImage || !canReset, action: onResetOriginal },
          { id: 'close', label: 'Close Document', icon: X, disabled: !hasImage, action: onCloseDocument },
        ];
      case 'edit':
        return [
          { id: 'undo', label: 'Undo', icon: Undo2, disabled: !hasImage || !canUndo, action: onUndo },
          { id: 'redo', label: 'Redo', icon: Redo2, disabled: !hasImage || !canRedo, action: onRedo },
          { divider: true },
          { id: 'cut', label: 'Cut', icon: Scissors, disabled: !hasImage || !canCopy, action: onCut },
          { id: 'copy', label: 'Copy', icon: Copy, disabled: !hasImage || !canCopy, action: onCopy },
          { id: 'copy-merged', label: 'Copy Merged', icon: Copy, disabled: !hasImage, action: onCopyMerged },
          { id: 'paste', label: 'Paste', icon: Clipboard, disabled: !hasImage || !canPaste, action: onPaste },
          { divider: true },
          { id: 'free-transform', label: 'Free Transform', icon: Scaling, disabled: !hasImage || !selectedLayerId, action: onFreeTransform },
          { id: 'rot-90-cw', label: 'Rotate 90° CW', icon: RotateCw, disabled: !hasImage, action: onRotate90CW },
          { id: 'rot-90-ccw', label: 'Rotate 90° CCW', icon: RotateCcw, disabled: !hasImage, action: onRotate90CCW },
          { id: 'rot-180', label: 'Rotate 180°', icon: RotateCw, disabled: !hasImage, action: onRotate180 },
          { id: 'flip-h', label: 'Flip Horizontal', disabled: !hasImage, action: onFlipH },
          { id: 'flip-v', label: 'Flip Vertical', disabled: !hasImage, action: onFlipV },
        ];
      case 'select':
        return [
          { id: 'sel-all', label: 'Select All Canvas', icon: Square, disabled: !hasImage, action: onSelectAll },
          { id: 'deselect', label: 'Deselect', icon: X, disabled: !hasImage || !activeSelection, action: onDeselect },
          { id: 'invert', label: 'Invert Selection', disabled: !hasImage || !activeSelection, action: onInvertSelection },
          { divider: true },
          { id: 'sel-all-layers', label: 'Select All Layers', icon: Layers, disabled: !hasImage, action: onSelectAllLayers },
          { id: 'desel-layers', label: 'Deselect Layers', disabled: !hasImage || selectedLayerIds.length === 0, action: onDeselectLayers },
          { divider: true },
          { id: 'del-pixels', label: 'Delete Selected Pixels', icon: Trash2, disabled: !hasImage || !activeSelection, action: onDeleteSelectedPixels },
          { id: 'to-mask', label: 'Convert Selection to Mask', disabled: !hasImage || !activeSelection, action: onConvertSelectionToMask },
        ];
      case 'view':
        return [
          { id: 'zoom-in', label: 'Zoom In', icon: ZoomIn, action: () => onZoomChange?.(Math.min(5, Number(((zoom || 1) + 0.25).toFixed(2)))) },
          { id: 'zoom-out', label: 'Zoom Out', icon: ZoomOut, action: () => onZoomChange?.(Math.max(0.1, Number(((zoom || 1) - 0.25).toFixed(2)))) },
          { id: 'fit', label: 'Fit on Screen', icon: Maximize, action: onFitScreen },
          { id: 'actual', label: '100% Actual Size', action: () => onZoomChange?.(1) },
          { divider: true },
          { id: 'rulers', label: 'Show Rulers', checked: showRulers, action: onToggleRulers },
          { id: 'guides', label: 'Show Guides', checked: showGuides, action: onToggleGuides },
        ];
      case 'image':
        return [
          { id: 'mode-rgb', label: 'Mode: RGB', checked: true, action: () => { } },
          { id: 'bit-depth-8', label: 'Bit Depth: 8 Bits/Channel', checked: true, action: () => { } },
          { divider: true },
          { id: 'adj-bc', label: 'Brightness / Contrast...', icon: Sliders, disabled: !hasImage, action: () => onOpenAdjustment?.('brightness') },
          { id: 'adj-hs', label: 'Hue / Saturation...', icon: Sliders, disabled: !hasImage, action: () => onOpenAdjustment?.('hue') },
          { id: 'adj-gray', label: 'Grayscale', disabled: !hasImage, action: () => onOpenAdjustment?.('grayscale') },
          { id: 'adj-inv', label: 'Invert', disabled: !hasImage, action: () => onOpenAdjustment?.('invert') },
          { divider: true },
          { id: 'img-size', label: 'Image Size...', icon: Scaling, disabled: !hasImage, action: () => onToolSelect?.('resize') },
          { id: 'canvas-size', label: 'Canvas Size...', icon: Crop, disabled: !hasImage, action: () => onToolSelect?.('canvas') },
          { id: 'canvas-bg', label: 'Canvas Background...', icon: Palette, disabled: !hasImage, action: onCanvasBackground },
          { id: 'trim-trans', label: 'Trim...', disabled: !hasImage, action: onTrimTransparent },
          { divider: true },
          { id: 'free-transform', label: 'Transform: Free Transform', icon: Scaling, disabled: !hasImage || !selectedLayerId, action: onFreeTransform },
        ];
      case 'layer':
        return [
          { id: 'new-layer', label: 'New Blank Layer', icon: Plus, disabled: !hasImage, action: onAddBlankLayer },
          { id: 'new-text', label: 'New Text Layer', icon: Type, disabled: !hasImage, action: onAddTextLayer },
          { id: 'new-shape', label: 'New Shape Layer', icon: Square, disabled: !hasImage, action: onAddShapeLayer },
          { id: 'dup-layer', label: 'Duplicate Layer', icon: Copy, disabled: !hasImage || !selectedLayerId, action: onDuplicateLayer },
          { id: 'del-layer', label: 'Delete Layer', icon: Trash2, disabled: !hasImage || !selectedLayerId, action: onDeleteLayer },
          { divider: true },
          { id: 'fx', label: 'Layer Style (Blending Options)...', icon: Sparkles, disabled: !hasImage || !selectedLayerId, action: onOpenBlendingOptions },
          { id: 'mask', label: 'Add Layer Mask', disabled: !hasImage || !selectedLayerId, action: onAddLayerMask },
          { id: 'clip', label: isCurrentLayerClipped ? 'Release Clipping Mask' : 'Create Clipping Mask', disabled: !hasImage || !selectedLayerId, action: onToggleClippingMask },
          { divider: true },
          { id: 'group', label: 'Group Selected Layers', disabled: !hasImage || selectedLayerIds.length < 2, action: onGroupSelected },
          { id: 'ungroup', label: 'Ungroup', disabled: !hasImage || !selectedLayerId, action: onUngroup },
          { id: 'merge', label: 'Merge Layers', disabled: !hasImage, action: onMergeLayers },
          { id: 'flatten', label: 'Flatten Image', disabled: !hasImage, action: onFlattenImage },
          { divider: true },
          { id: 'front', label: 'Bring to Front', disabled: !hasImage || !selectedLayerId, action: onBringToFront },
          { id: 'up', label: 'Bring Forward', disabled: !hasImage || !selectedLayerId, action: onMoveUp },
          { id: 'down', label: 'Send Backward', disabled: !hasImage || !selectedLayerId, action: onMoveDown },
          { id: 'back', label: 'Send to Back', disabled: !hasImage || !selectedLayerId, action: onSendToBack },
        ];
      case 'filters':
        return FILTER_ITEMS.map((f) => ({
          id: f.id,
          label: f.label,
          icon: Sparkles,
          disabled: !hasImage,
          action: () => onOpenFilter?.(f),
        }));
      case 'window':
        return [
          { id: 'win-props', label: 'Properties', icon: Sliders, action: () => onSelectSidePanelTab?.('properties') },
          { id: 'win-layers', label: 'Layers', icon: Layers, action: () => onSelectSidePanelTab?.('layers') },
          { id: 'win-history', label: 'History', icon: RotateCcw, action: () => onSelectSidePanelTab?.('history') },
          { id: 'win-assets', label: 'Assets Library', icon: Files, action: () => onToggleAssets?.() },
        ];
      case 'more':
        return [
          { id: 'type-h', label: 'Type Tool', icon: Type, disabled: !hasImage, action: () => onToolSelect?.('text') },
          { id: 'type-v', label: 'Vertical Type Tool', icon: Type, disabled: !hasImage, action: () => onToolSelect?.('text-vertical') },
          { id: 'type-mask', label: 'Type Mask Tool', icon: Type, disabled: !hasImage, action: () => onToolSelect?.('text-mask-h') },
          { divider: true },
          { id: 'shortcuts', label: 'Keyboard Shortcuts...', icon: HelpCircle, action: onOpenShortcutsModal },
          { divider: true },
          { id: 'info-about', label: 'About Photoshop Studio', icon: HelpCircle, action: () => onOpenInfoPage?.('about') },
          { id: 'info-privacy', label: 'Privacy Policy', icon: HelpCircle, action: () => onOpenInfoPage?.('privacy') },
          { id: 'info-terms', label: 'Terms of Service', icon: HelpCircle, action: () => onOpenInfoPage?.('terms') },
          { id: 'info-cookies', label: 'Cookie Policy', icon: HelpCircle, action: () => onOpenInfoPage?.('cookies') },
          { id: 'info-disclaimer', label: 'Disclaimer', icon: HelpCircle, action: () => onOpenInfoPage?.('disclaimer') },
          { id: 'info-contact', label: 'Contact Us', icon: HelpCircle, action: () => onOpenInfoPage?.('contact') },
          { id: 'info-preferences', label: 'Privacy Preferences', icon: HelpCircle, action: () => onOpenInfoPage?.('preferences') },
        ];
      default:
        return [];
    }
  };

  const activeMenuMeta = ROOT_MENUS.find((m) => m.id === (activeSubmenu || renderedSubmenu));
  const submenuKey = activeSubmenu || renderedSubmenu;
  const submenuItems = submenuKey ? getSubmenuItems(submenuKey) : [];

  const drawerContent = (
    <div
      className={styles.drawerBackdrop}
      data-testid="mobile-editor-menu-backdrop"
      onClick={onClose}
      onTouchStart={(e) => e.stopPropagation()}
      role="dialog"
      aria-modal="true"
      aria-label="Editor Navigation Menu"
    >
      <div
        className={styles.drawerSheet}
        data-testid="mobile-editor-menu-drawer"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.drawerHeader}>
          {activeSubmenu ? (
            <button
              type="button"
              className={styles.backBtn}
              onClick={() => setActiveSubmenu(null)}
              data-testid="mobile-menu-back-btn"
            >
              <ChevronLeft size={18} />
              <span>Back</span>
            </button>
          ) : (
            <span className={styles.drawerTitle}>Editor Menu</span>
          )}
          {activeSubmenu && activeMenuMeta && (
            <span className={styles.drawerTitle} data-testid="mobile-submenu-title">
              {activeMenuMeta.label}
            </span>
          )}
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close Menu"
            data-testid="mobile-menu-close-btn"
          >
            <X size={18} />
          </button>
        </div>

        <div className={styles.drawerViewport}>
          <div
            className={`${styles.panelsTrack} ${activeSubmenu ? styles.panelsTrackSubmenu : ''}`}
            data-testid="mobile-menu-panels-track"
          >
            <div
              className={styles.menuPanel}
              aria-hidden={Boolean(activeSubmenu)}
              data-testid="mobile-menu-root-panel"
            >
              <div className={styles.menuList}>
                {ROOT_MENUS.map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      className={styles.rootMenuItem}
                      data-testid={`mobile-menu-cat-${m.id}`}
                      tabIndex={activeSubmenu ? -1 : 0}
                      onClick={() => openSubmenu(m.id)}
                    >
                      <span className={styles.itemLeft}>
                        <Icon size={17} />
                        <span>{m.label}</span>
                      </span>
                      <ChevronRight size={18} className={styles.chevronRight} />
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              ref={submenuPanelRef}
              className={styles.menuPanel}
              aria-hidden={!activeSubmenu}
              data-testid="mobile-menu-submenu-panel"
            >
              <div className={styles.menuList}>
                {submenuItems.map((item, idx) =>
                  item.divider ? (
                    <div key={`div-${idx}`} className={styles.divider} />
                  ) : (
                    <button
                      key={item.id}
                      type="button"
                      className={styles.subMenuItem}
                      disabled={item.disabled}
                      tabIndex={activeSubmenu ? 0 : -1}
                      data-testid={`mobile-submenu-${submenuKey}-${item.id}`}
                      onClick={() => runCmd(item.action)}
                    >
                      <span className={styles.itemLeft}>
                        {item.icon && <item.icon size={16} />}
                        <span>{item.label}</span>
                      </span>
                      {item.checked && <Check size={16} />}
                    </button>
                  )
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(drawerContent, document.body)
    : drawerContent;
}

export function MobileWorkspaceMenu({
  isOpen,
  onClose,
  hasImage,
  zoom,
  onZoomChange,
  onFitScreen,
  isFullscreen,
  onToggleFullscreen,
  isPanActive,
  onTogglePan,
  theme,
  onToggleTheme,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onAddImageLayer,
  onDownload,
  onOpenExportAs,
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const zoomPct = Math.round((zoom || 1) * 100);
  const runAndClose = (fn) => {
    fn?.();
    onClose?.();
  };

  const workspaceContent = (
    <div
      className={styles.popoverBackdrop}
      onClick={onClose}
      data-testid="mobile-workspace-backdrop"
    >
      <div
        className={styles.workspaceMenu}
        data-testid="mobile-workspace-menu"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className={styles.wsItem}
          disabled={!hasImage}
          onClick={() => runAndClose(onOpenExportAs || (() => onDownload?.('image/png')))}
          data-testid="mobile-ws-export"
        >
          <Download size={15} />
          <span>Download</span>
        </button>

        <button
          type="button"
          className={styles.wsItem}
          disabled={!hasImage}
          onClick={() => runAndClose(onAddImageLayer)}
          data-testid="mobile-ws-add-image"
        >
          <ImagePlus size={15} />
          <span>Add Image</span>
        </button>

        <div className={styles.divider} />
        <div className={styles.sectionLabel}>Zoom &amp; View</div>
        <div className={styles.zoomStepperRow}>
          <button
            type="button"
            className={styles.zoomStepBtn}
            onClick={() => onZoomChange?.(Math.max(0.1, Number(((zoom || 1) - 0.25).toFixed(2))))}
            aria-label="Zoom Out"
            data-testid="mobile-ws-zoom-out"
          >
            <ZoomOut size={15} />
          </button>
          <span className={styles.zoomValue} data-testid="mobile-ws-zoom-value">{zoomPct}%</span>
          <button
            type="button"
            className={styles.zoomStepBtn}
            onClick={() => onZoomChange?.(Math.min(5, Number(((zoom || 1) + 0.25).toFixed(2))))}
            aria-label="Zoom In"
            data-testid="mobile-ws-zoom-in"
          >
            <ZoomIn size={15} />
          </button>
        </div>

        <div className={styles.zoomPresetsRow}>
          {[0.5, 1, 1.5, 2].map((z) => (
            <button
              key={z}
              type="button"
              className={`${styles.zoomPresetChip} ${Math.round(z * 100) === zoomPct ? styles.zoomPresetChipActive : ''}`}
              onClick={() => runAndClose(() => onZoomChange?.(z))}
              data-testid={`mobile-ws-zoom-${Math.round(z * 100)}`}
            >
              {Math.round(z * 100)}%
            </button>
          ))}
        </div>

        <button
          type="button"
          className={styles.wsItem}
          onClick={() => runAndClose(onFitScreen)}
          data-testid="mobile-ws-fit"
        >
          <Maximize size={15} />
          <span>Fit Canvas</span>
        </button>

        <button
          type="button"
          className={styles.wsItem}
          onClick={() => runAndClose(onToggleFullscreen)}
          data-testid="mobile-ws-fullscreen"
        >
          {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
        </button>

        <button
          type="button"
          className={`${styles.wsItem} ${isPanActive ? styles.wsItemActive : ''}`}
          onClick={() => runAndClose(onTogglePan)}
          data-testid="mobile-ws-pan"
        >
          <Hand size={15} />
          <span>Hand / Pan View</span>
        </button>

        <div className={styles.divider} />
        <div className={styles.sectionLabel}>Appearance</div>
        <button
          type="button"
          className={styles.wsItem}
          onClick={() => runAndClose(onToggleTheme)}
          data-testid="mobile-ws-theme"
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          <span>{theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
        </button>

        <div className={styles.divider} />
        <div className={styles.sectionLabel}>Document Actions</div>
        <div className={styles.undoRedoRow}>
          <button
            type="button"
            className={styles.wsMiniBtn}
            disabled={!hasImage || !canUndo}
            onClick={() => runAndClose(onUndo)}
            data-testid="mobile-ws-undo"
          >
            <Undo2 size={15} />
            <span>Undo</span>
          </button>
          <button
            type="button"
            className={styles.wsMiniBtn}
            disabled={!hasImage || !canRedo}
            onClick={() => runAndClose(onRedo)}
            data-testid="mobile-ws-redo"
          >
            <Redo2 size={15} />
            <span>Redo</span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(workspaceContent, document.body)
    : workspaceContent;
}


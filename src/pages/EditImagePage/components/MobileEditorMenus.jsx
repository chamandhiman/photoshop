import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ChevronRight,
  ChevronDown,
  FileText,
  Scissors,
  MousePointer,
  Eye,
  Sliders,
  Layers,
  Sparkles,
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
  FolderOpen,
  Save,
  Copy,
  Clipboard,
  Trash2,
  RotateCw,
  FlipHorizontal2,
  FlipVertical2,
  Crop,
  Scaling,
  Settings,
  Check,
  History,
  SquareDashed,
  Ruler,
  Grid,
  Wand2,
  Droplets,
  SlidersHorizontal,
} from 'lucide-react';
import styles from './MobileEditorMenus.module.css';

export function MobileHamburgerMenu({
  isOpen,
  onClose,
  hasImage,
  canUndo,
  canRedo,
  canCopy,
  canPaste,
  activeSelection,
  selectedLayerId,
  selectedLayerIds = [],
  showRulers,
  showGuides,
  zoom,
  onNewBlankCanvas,
  onTriggerUpload,
  onOpenFile,
  onOpenRecentProjects,
  onSaveProject,
  onSaveProjectAs,
  onOpenExportAs,
  onDownload,
  onUndo,
  onRedo,
  onCut,
  onCopy,
  onPaste,
  onRotate90CW,
  onFlipH,
  onFlipV,
  onSelectAll,
  onDeselect,
  onInvertSelection,
  onTransformSelection,
  onDeleteSelectedPixels,
  onZoomChange,
  onFitScreen,
  onToggleRulers,
  onToggleGuides,
  onImageResolution,
  onOpenAdjustment,
  onAddBlankLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onGroupSelected,
  onMergeLayers,
  onFlattenImage,
  onToolSelect,
  onOpenFilter,
  onSelectSidePanelTab,
  onOpenPreferences,
}) {
  const [expandedSection, setExpandedSection] = useState('document');

  useEffect(() => {
    if (!isOpen) {
      setExpandedSection('document');
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const runCmd = (fn) => {
    fn?.();
    onClose?.();
  };

  const toggleSection = (id) => {
    setExpandedSection((prev) => (prev === id ? null : id));
  };

  const sections = [
    {
      id: 'document',
      title: 'DOCUMENT',
      icon: FileText,
      items: [
        {
          id: 'new-project',
          label: 'New Project',
          icon: Plus,
          onClick: () => runCmd(onNewBlankCanvas),
        },
        {
          id: 'open-file',
          label: 'Open File',
          icon: FolderOpen,
          onClick: () => runCmd(onOpenFile || onTriggerUpload),
        },
        {
          id: 'recent-projects',
          label: 'Recent Projects',
          icon: History,
          onClick: () => runCmd(onOpenRecentProjects),
        },
        {
          id: 'save',
          label: 'Save',
          icon: Save,
          disabled: !hasImage,
          onClick: () => runCmd(onSaveProject),
        },
        {
          id: 'save-as',
          label: 'Save As',
          icon: Save,
          disabled: !hasImage,
          onClick: () => runCmd(onSaveProjectAs),
        },
        {
          id: 'export-as',
          label: 'Export As',
          icon: Download,
          disabled: !hasImage,
          onClick: () => runCmd(onOpenExportAs || (() => onDownload?.('image/png'))),
        },
      ],
    },
    {
      id: 'edit',
      title: 'EDIT',
      icon: Scissors,
      items: [
        {
          id: 'undo',
          label: 'Undo',
          icon: Undo2,
          disabled: !hasImage || !canUndo,
          onClick: () => runCmd(onUndo),
        },
        {
          id: 'redo',
          label: 'Redo',
          icon: Redo2,
          disabled: !hasImage || !canRedo,
          onClick: () => runCmd(onRedo),
        },
        {
          id: 'cut',
          label: 'Cut',
          icon: Scissors,
          disabled: !hasImage,
          onClick: () => runCmd(onCut),
        },
        {
          id: 'copy',
          label: 'Copy',
          icon: Copy,
          disabled: !hasImage || !canCopy,
          onClick: () => runCmd(onCopy),
        },
        {
          id: 'paste',
          label: 'Paste',
          icon: Clipboard,
          disabled: !hasImage || !canPaste,
          onClick: () => runCmd(onPaste),
        },
        {
          id: 'delete',
          label: 'Delete',
          icon: Trash2,
          disabled:
            !hasImage ||
            (!activeSelection && (!selectedLayerId || selectedLayerId === 'background')),
          onClick: () =>
            runCmd(
              activeSelection ? onDeleteSelectedPixels : () => onDeleteLayer?.(selectedLayerId)
            ),
        },
        {
          id: 'preferences',
          label: 'Preferences',
          icon: Settings,
          onClick: () => runCmd(onOpenPreferences),
        },
      ],
    },
    {
      id: 'canvas-image',
      title: 'CANVAS & IMAGE',
      icon: Sliders,
      items: [
        {
          id: 'image-size',
          label: 'Image Size',
          icon: Scaling,
          disabled: !hasImage,
          onClick: () => runCmd(onImageResolution),
        },
        {
          id: 'canvas-size',
          label: 'Canvas Size',
          icon: Maximize,
          disabled: !hasImage,
          onClick: () => runCmd(() => onToolSelect?.('canvas')),
        },
        {
          id: 'crop',
          label: 'Crop',
          icon: Crop,
          disabled: !hasImage,
          onClick: () => runCmd(() => onToolSelect?.('crop')),
        },
        {
          id: 'rotate',
          label: 'Rotate',
          icon: RotateCw,
          disabled: !hasImage,
          onClick: () => runCmd(onRotate90CW),
        },
        {
          id: 'flip-h',
          label: 'Flip Horizontal',
          icon: FlipHorizontal2,
          disabled: !hasImage,
          onClick: () => runCmd(onFlipH),
        },
        {
          id: 'flip-v',
          label: 'Flip Vertical',
          icon: FlipVertical2,
          disabled: !hasImage,
          onClick: () => runCmd(onFlipV),
        },
      ],
    },
    {
      id: 'layers',
      title: 'LAYERS',
      icon: Layers,
      items: [
        {
          id: 'new-layer',
          label: 'New Layer',
          icon: Plus,
          disabled: !hasImage,
          onClick: () => runCmd(onAddBlankLayer),
        },
        {
          id: 'duplicate-layer',
          label: 'Duplicate Layer',
          icon: Copy,
          disabled: !hasImage || !selectedLayerId,
          onClick: () => runCmd(() => onDuplicateLayer?.(selectedLayerId)),
        },
        {
          id: 'group-layers',
          label: 'Group Layers',
          icon: Layers,
          disabled: !hasImage || selectedLayerIds.length < 2,
          onClick: () => runCmd(onGroupSelected),
        },
        {
          id: 'merge-layers',
          label: 'Merge Layers',
          icon: Layers,
          disabled: !hasImage || selectedLayerIds.length < 2,
          onClick: () => runCmd(onMergeLayers),
        },
        {
          id: 'flatten-image',
          label: 'Flatten Image',
          icon: Layers,
          disabled: !hasImage,
          onClick: () => runCmd(onFlattenImage),
        },
        {
          id: 'layer-properties',
          label: 'Layer Properties',
          icon: SlidersHorizontal,
          disabled: !hasImage,
          onClick: () => runCmd(() => onSelectSidePanelTab?.('properties')),
        },
      ],
    },
    {
      id: 'selection',
      title: 'SELECTION',
      icon: MousePointer,
      items: [
        {
          id: 'select-all',
          label: 'Select All',
          icon: SquareDashed,
          disabled: !hasImage,
          onClick: () => runCmd(onSelectAll),
        },
        {
          id: 'deselect',
          label: 'Deselect',
          icon: X,
          disabled: !hasImage || !activeSelection,
          onClick: () => runCmd(onDeselect),
        },
        {
          id: 'invert-selection',
          label: 'Invert Selection',
          icon: SquareDashed,
          disabled: !hasImage || !activeSelection,
          onClick: () => runCmd(onInvertSelection),
        },
        {
          id: 'transform-selection',
          label: 'Transform Selection',
          icon: Scaling,
          disabled: !hasImage || !activeSelection,
          onClick: () => runCmd(onTransformSelection),
        },
      ],
    },
    {
      id: 'effects',
      title: 'EFFECTS',
      icon: Sparkles,
      items: [
        {
          id: 'adjustments',
          label: 'Adjustments',
          icon: SlidersHorizontal,
          disabled: !hasImage,
          onClick: () => runCmd(() => onOpenAdjustment?.('brightness-contrast')),
        },
        {
          id: 'filters',
          label: 'Filters',
          icon: Wand2,
          disabled: !hasImage,
          onClick: () => runCmd(() => onOpenFilter?.('gaussian-blur')),
        },
        {
          id: 'blur',
          label: 'Blur',
          icon: Droplets,
          disabled: !hasImage,
          onClick: () => runCmd(() => onOpenFilter?.('gaussian-blur')),
        },
        {
          id: 'noise',
          label: 'Noise',
          icon: Sparkles,
          disabled: !hasImage,
          onClick: () => runCmd(() => onOpenFilter?.('add-noise')),
        },
      ],
    },
    {
      id: 'view',
      title: 'VIEW',
      icon: Eye,
      items: [
        {
          id: 'zoom-in',
          label: 'Zoom In',
          icon: ZoomIn,
          disabled: !hasImage,
          onClick: () => runCmd(() => onZoomChange?.(Math.min(8, (zoom || 1) * 1.25))),
        },
        {
          id: 'zoom-out',
          label: 'Zoom Out',
          icon: ZoomOut,
          disabled: !hasImage,
          onClick: () => runCmd(() => onZoomChange?.(Math.max(0.1, (zoom || 1) / 1.25))),
        },
        {
          id: 'fit-canvas',
          label: 'Fit Canvas',
          icon: Maximize,
          disabled: !hasImage,
          onClick: () => runCmd(onFitScreen),
        },
        {
          id: 'actual-size',
          label: 'Actual Size',
          icon: Maximize2,
          disabled: !hasImage,
          onClick: () => runCmd(() => onZoomChange?.(1)),
        },
        {
          id: 'toggle-rulers',
          label: 'Show/Hide Rulers',
          icon: Ruler,
          active: Boolean(showRulers),
          onClick: () => runCmd(onToggleRulers),
        },
        {
          id: 'toggle-grid',
          label: 'Show/Hide Grid',
          icon: Grid,
          active: Boolean(showGuides),
          onClick: () => runCmd(onToggleGuides),
        },
      ],
    },
  ];

  const drawerContent = (
    <div
      className={styles.drawerBackdrop}
      onClick={onClose}
      data-testid="mobile-hamburger-backdrop"
    >
      <aside
        className={styles.drawerSheet}
        role="dialog"
        aria-modal="true"
        aria-label="Editor Menu"
        data-testid="mobile-hamburger-drawer"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.drawerHeader}>
          <div className={styles.drawerBrand}>
            <span className={styles.psBadge} aria-hidden="true">Ps</span>
            <span className={styles.drawerTitle} data-testid="mobile-editor-menu-title">
              Editor Menu
            </span>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close Editor Menu"
            data-testid="mobile-drawer-close"
          >
            <X size={18} />
          </button>
        </div>

        <nav className={styles.drawerScrollBody} aria-label="Mobile Editor Sections">
          <div className={styles.accordionList}>
            {sections.map((section) => {
              const SecIcon = section.icon;
              const isExpanded = expandedSection === section.id;
              return (
                <div
                  key={section.id}
                  className={`${styles.accordionSection} ${isExpanded ? styles.accordionSectionActive : ''}`}
                  data-testid={`mobile-menu-section-${section.id}`}
                >
                  <button
                    type="button"
                    className={`${styles.sectionHeaderBtn} ${isExpanded ? styles.sectionHeaderBtnActive : ''}`}
                    onClick={() => toggleSection(section.id)}
                    aria-expanded={isExpanded}
                    data-testid={`mobile-menu-toggle-${section.id}`}
                  >
                    <span className={styles.sectionHeaderLeft}>
                      <SecIcon size={16} className={styles.sectionIcon} aria-hidden="true" />
                      <span>{section.title}</span>
                    </span>
                    {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                  </button>

                  {isExpanded && (
                    <div className={styles.sectionItems} role="group" aria-label={section.title}>
                      {section.items.map((item) => {
                        const ItemIcon = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            className={styles.actionRowBtn}
                            disabled={Boolean(item.disabled)}
                            onClick={item.onClick}
                            data-testid={`mobile-menu-action-${item.id}`}
                          >
                            <span className={styles.actionRowLeft}>
                              <ItemIcon size={15} className={styles.actionIcon} aria-hidden="true" />
                              <span>{item.label}</span>
                            </span>
                            {item.active && <Check size={14} className={styles.activeCheck} />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </nav>
      </aside>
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
    if (!isOpen) return undefined;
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

import { Fragment, useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import {
  Menu,
  ChevronDown,
  Undo2,
  Settings,
  Redo2,
  Maximize,
  Maximize2,
  Minimize2,
  Hand,
  ImagePlus,
  Download,
  Square,
  Upload,
  FolderOpen,
  FileImage,
  RotateCcw,
  X,
  Scissors,
  Copy,
  Clipboard,
  Trash2,
  Sliders,
  Sparkles,
  HelpCircle,
  FileText,
  SlidersHorizontal,
  Layers,
  Type,
  Eye,
  Crop,
  Scaling,
  RotateCw,
  Palette,
  Check,
  Move,
  Files,
  Save,
  Info,
  Folder,
  FolderMinus,
  Moon,
  Sun,
  Contrast,
  ChevronRight,
  MoreVertical,
  Plus,
  User,
  LogOut,
  ShieldCheck,
  LayoutDashboard,
  Cloud,
  Cookie,
  AlertTriangle,
  Mail,
  Wand2,
  Eraser,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import CloudStatusBadge from '@/components/common/CloudStatusBadge';
import { ROUTES } from '@/routes/paths';
import { InfoModal } from '@/components/info/InfoModal';
import { INFO_MENU_ITEMS } from '@/components/info/infoPagesContent';
import { FILTER_ITEMS } from './EditorTopBar';
import { AI_IMAGE_TOOLS } from '../utils/aiToolsCatalog';
import { MobileHamburgerMenu, MobileWorkspaceMenu } from './MobileEditorMenus';
import styles from './ApplicationMenuBar.module.css';

export function ApplicationMenuBar({
  hasImage = false,
  onNewBlankCanvas,
  onTriggerUpload,
  onOpenFile,
  onSaveProject,
  onSaveProjectAs,
  onSaveCloudProject,
  hasCloudProject = false,
  isSavingCloud = false,
  onExportPsd,
  onExportTemplateJson,
  onExportSvg,
  onOpenExportAs,
  onAddImageLayer,
  onDownload,
  onResetOriginal,
  canReset = false,
  onCloseDocument,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onCut,
  onCopy,
  onCopyMerged,
  onPaste,
  canCopy = false,
  canPaste = false,
  zoom = 1,
  onZoomChange,
  onFitScreen,
  isPanActive = false,
  onTogglePan,
  theme = 'light',
  onToggleTheme,
  onToolSelect,
  // Layer callbacks
  onAddBlankLayer,
  onAddTextLayer,
  onAddShapeLayer,
  onDuplicateLayer,
  onGroupSelected,
  onUngroup,
  onDeleteLayer,
  onBringToFront,
  onMoveUp,
  onMoveDown,
  onSendToBack,
  onToggleClippingMask,
  isCurrentLayerClipped = false,
  onAddLayerMask,
  onOpenBlendingOptions,
  onMergeLayers,
  // Selection callbacks
  activeSelection,
  onSelectAll,
  onSelectAllLayers,
  onDeselect,
  onDeselectLayers,
  selectedLayerIds = [],
  selectedLayerId = null,
  onInvertSelection,
  onModifySelection,
  onTransformSelection,
  onDeleteSelectedPixels,
  onConvertSelectionToMask,
  onOpenPreferences,
  // Filter callback
  onOpenFilter,
  onRemoveBackground,
  isRemovingBg = false,
  onStartObjectRemoval,
  // View toggles
  showRulers = true,
  onToggleRulers,
  showGuides = true,
  onToggleGuides,
  onSelectSidePanelTab,
  onToggleAssets,
  isAssetsOpen = false,
  onOpenTemplates,
  isTemplatesOpen = false,
  // Rotation / Transform callbacks
  onFreeTransform,
  onRotate90CW,
  onRotate90CCW,
  onRotate180,
  onFlipH,
  onFlipV,
  // Canvas / Image specific callbacks
  onCanvasBackground,
  onFlipCanvasH,
  onFlipCanvasV,
  onFitCanvasToContent,
  onImageResolution,
  onTrimTransparent,
  onTrimWhite,
  onTrimTopLeft,
  onCropToSelection,
  onCropToDocumentBounds,
  onOpenAdjustment,
  onShowImageInfo,
  activeDocumentName = 'Untitled Document',
  isLayersOpen = false,
  onToggleLayers,
  onDuplicateDocument,
  onFlattenImage,
  onOpenShortcutsModal,
}) {
  const [activeMenu, setActiveMenu] = useState(null);
  const [activeInfoPage, setActiveInfoPage] = useState(null);
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileWorkspaceOpen, setMobileWorkspaceOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const menuBarRef = useRef(null);
  const navigate = useNavigate();
  const { user, profile, role, isAuthenticated, isAdmin, logout } = useAuth();
  const isMac = typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

  const displayName = (profile?.displayName || user?.displayName || '').trim();
  const displayEmail = (profile?.email || user?.email || '').trim();
  const photoURL = profile?.photoURL || user?.photoURL || '';
  const roleLabel =
    role === 'admin' ? 'Admin' : role === 'premium' ? 'Premium' : 'User';
  const avatarInitials = (displayName || displayEmail || 'U')
    .slice(0, 1)
    .toUpperCase();

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setLogoutError('');
    setIsLoggingOut(true);
    try {
      await logout();
      setActiveMenu(null);
      navigate(ROUTES.login, { replace: true });
    } catch (err) {
      setLogoutError(err?.message || 'Failed to log out. Please try again.');
    } finally {
      setIsLoggingOut(false);
    }
  };

  // Close menus on outside click or Escape
  useEffect(() => {
    function handleClickOutside(e) {
      if (e.target?.closest?.('[data-testid="submenu-select-modify"]')) {
        return;
      }
      if (menuBarRef.current && !menuBarRef.current.contains(e.target)) {
        setActiveMenu(null);
        setZoomMenuOpen(false);
      }
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setActiveMenu(null);
        setZoomMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const [openImageSubmenu, setOpenImageSubmenu] = useState(null);
  const [openSelectSubmenu, setOpenSelectSubmenu] = useState(null);
  const [selectModifyPos, setSelectModifyPos] = useState({ top: 0, left: 0 });
  const selectModifyAnchorRef = useRef(null);
  const selectSubmenuTimerRef = useRef(null);
  const [selectModifyDialog, setSelectModifyDialog] = useState(null); // { mode: 'expand' | 'contract' }
  const [modifyPxInput, setModifyPxInput] = useState('10');
  const [modifyError, setModifyError] = useState('');

  const clearSelectSubmenuTimer = () => {
    if (selectSubmenuTimerRef.current) {
      clearTimeout(selectSubmenuTimerRef.current);
      selectSubmenuTimerRef.current = null;
    }
  };

  const openModifySubmenu = () => {
    clearSelectSubmenuTimer();
    const anchor = selectModifyAnchorRef.current;
    if (anchor && typeof window !== 'undefined') {
      const rect = anchor.getBoundingClientRect();
      const flyoutW = 196;
      const flyoutH = 88;
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 800;
      const fitsRight = rect.right + flyoutW <= vw - 8;
      const left = fitsRight
        ? Math.max(8, rect.right - 2)
        : Math.max(8, rect.left - flyoutW + 2);
      const top = Math.max(8, Math.min(rect.top - 4, vh - flyoutH - 8));
      setSelectModifyPos({ top, left });
    }
    setOpenSelectSubmenu('modify');
  };

  const scheduleCloseModifySubmenu = () => {
    clearSelectSubmenuTimer();
    selectSubmenuTimerRef.current = setTimeout(() => {
      setOpenSelectSubmenu((prev) => (prev === 'modify' ? null : prev));
    }, 120);
  };

  useEffect(() => {
    if (activeMenu !== 'image') setOpenImageSubmenu(null);
    if (activeMenu !== 'select') {
      clearSelectSubmenuTimer();
      setOpenSelectSubmenu(null);
    }
  }, [activeMenu]);

  useEffect(() => {
    if (!selectModifyDialog) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setSelectModifyDialog(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectModifyDialog]);

  const openModifyDialog = (mode) => {
    setActiveMenu(null);
    setOpenSelectSubmenu(null);
    setModifyPxInput('10');
    setModifyError('');
    setSelectModifyDialog({ mode });
  };

  const handleConfirmModifyDialog = (e) => {
    e.preventDefault();
    if (!selectModifyDialog) return;
    const trimmed = String(modifyPxInput).trim();
    const val = Number(trimmed);
    if (!trimmed || !Number.isFinite(val) || val <= 0) {
      setModifyError('Please enter a valid positive number of pixels (greater than 0).');
      return;
    }
    if (val > 2000) {
      setModifyError('Maximum allowed value is 2000 px.');
      return;
    }
    onModifySelection?.(selectModifyDialog.mode, Math.round(val));
    setSelectModifyDialog(null);
  };

  const handleToggleMenu = (menuKey) => {
    setActiveMenu((prev) => (prev === menuKey ? null : menuKey));
  };

  const handleItemClick = (action) => {
    setActiveMenu(null);
    if (typeof action === 'function') action();
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => { });
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => { });
      setIsFullscreen(false);
    }
  };

  const ZOOM_PRESETS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];

  // Group filter items by category
  const filterCategories = ['BLUR', 'SHARPEN', 'NOISE & TEXTURE', 'STYLIZE', 'ADJUSTMENTS'];

  return (
    <header className={styles.menuBar} ref={menuBarRef} data-testid="application-menu-bar">
      {/* -------------------------------------------------------------
          LEFT SECTION: Hamburger, Logo, Desktop Text Menus
          ------------------------------------------------------------- */}
      <div className={styles.leftSection}>
        {/* 1. Mobile Hamburger button */}
        <button
          type="button"
          className={styles.hamburgerBtn}
          onClick={() => {
            setMobileWorkspaceOpen(false);
            setMobileMenuOpen((p) => !p);
          }}
          title="Open Editor Menu"
          aria-label="Application Menu"
          data-testid="hamburger-menu-btn"
        >
          <Menu size={18} />
        </button>

        {/* 2. Photoshop Studio Logo */}
        <Link to="/" className={styles.brandLogoWrap} title="Photoshop Studio">
          <span className={styles.brandPsBadge} aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="ps-badge-bg" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#08325E" />
                  <stop offset="100%" stopColor="#041933" />
                </linearGradient>
              </defs>
              <rect x="1" y="1" width="22" height="22" rx="5" fill="url(#ps-badge-bg)" stroke="#2699FF" strokeWidth="1.4" />
              <text
                x="12"
                y="16.2"
                textAnchor="middle"
                fontFamily="system-ui, -apple-system, 'Segoe UI', sans-serif"
                fontWeight="800"
                fontSize="11.5"
                letterSpacing="-0.4"
                fill="#4CC2FF"
              >
                Ps
              </text>
            </svg>
          </span>
          <span className={styles.brandMainText}>Photoshop Studio</span>
        </Link>
        {hasImage && (
          <button
            type="button"
            className={styles.mobileDocChip}
            onClick={onShowImageInfo}
            title={activeDocumentName}
            data-testid="mobile-header-doc-name"
          >
            {activeDocumentName}
          </button>
        )}

        {/* 3. Vertical Separator */}
        <div className={styles.vSeparator} aria-hidden="true" />

        {/* 4. Desktop Text Menus Track */}
        <nav className={styles.menusTrack} aria-label="Desktop Menu Bar">
          {/* FILE MENU */}
          <div className={styles.menuItemContainer}>
            <button
              type="button"
              className={`${styles.menuButton} ${activeMenu === 'file' ? styles.menuButtonActive : ''}`}
              onClick={() => handleToggleMenu('file')}
              data-testid="menu-btn-file"
              aria-expanded={activeMenu === 'file'}
            >
              <span>File</span>
              <ChevronDown size={11} className={styles.menuChevron} />
            </button>

            {activeMenu === 'file' && (
              <div className={styles.dropdownPopover} role="menu" data-testid="dropdown-menu-file">
                <button
                  type="button"
                  className={styles.dropdownItem}
                  onClick={() => handleItemClick(onNewBlankCanvas)}
                  data-testid="menu-file-new"
                >
                  <div className={styles.itemLabelGroup}>
                    <Square size={13} className={styles.itemIcon} />
                    <span>New Document...</span>
                  </div>
                  <span className={styles.shortcutBadge}>Ctrl+N</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  onClick={() => handleItemClick(onOpenFile || onTriggerUpload)}
                  data-testid="menu-file-open"
                >
                  <div className={styles.itemLabelGroup}>
                    <FolderOpen size={13} className={styles.itemIcon} />
                    <span>Open File...</span>
                  </div>
                  <span className={styles.shortcutBadge}>{isMac ? '⌘O' : 'Ctrl+O'}</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onAddImageLayer)}
                  data-testid="menu-file-add-layer"
                >
                  <div className={styles.itemLabelGroup}>
                    <ImagePlus size={13} className={styles.itemIcon} />
                    <span>Add Image Layer...</span>
                  </div>
                </button>

                <div className={styles.dropdownDivider} />

                {/* SAVE PROJECT & SAVE PROJECT AS */}
                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onSaveProject)}
                  data-testid="menu-file-save-project"
                >
                  <div className={styles.itemLabelGroup}>
                    <Save size={13} className={styles.itemIcon} />
                    <span>Save Project</span>
                  </div>
                  <span className={styles.shortcutBadge}>{isMac ? '⌘S' : 'Ctrl+S'}</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onSaveProjectAs)}
                  data-testid="menu-file-save-project-as"
                >
                  <div className={styles.itemLabelGroup}>
                    <Save size={13} className={styles.itemIcon} />
                    <span>Save Project As...</span>
                  </div>
                  <span className={styles.shortcutBadge}>{isMac ? '⇧⌘S' : 'Ctrl+Shift+S'}</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage || !isAuthenticated || isSavingCloud}
                  onClick={() => handleItemClick(() => onSaveCloudProject?.(false))}
                  title={!isAuthenticated ? 'Sign in to save projects to the cloud' : 'Save project to your cloud workspace'}
                  data-testid="menu-file-save-cloud"
                >
                  <div className={styles.itemLabelGroup}>
                    <Cloud size={13} className={styles.itemIcon} />
                    <span>
                      {isSavingCloud
                        ? 'Saving to Cloud...'
                        : hasCloudProject
                          ? 'Update Cloud Project'
                          : 'Save to Cloud'}
                    </span>
                  </div>
                </button>

                {isAuthenticated && hasCloudProject && (
                  <button
                    type="button"
                    className={styles.dropdownItem}
                    disabled={!hasImage || isSavingCloud}
                    onClick={() => handleItemClick(() => onSaveCloudProject?.(true))}
                    data-testid="menu-file-save-cloud-new"
                  >
                    <div className={styles.itemLabelGroup}>
                      <Cloud size={13} className={styles.itemIcon} />
                      <span>Save Cloud Project As New...</span>
                    </div>
                  </button>
                )}

                <div className={styles.dropdownDivider} />

                {/* EXPORT OPTIONS */}
                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onOpenExportAs)}
                  data-testid="menu-file-export-as"
                >
                  <div className={styles.itemLabelGroup}>
                    <Upload size={13} className={styles.itemIcon} />
                    <span>Export As...</span>
                  </div>
                  <span className={styles.shortcutBadge}>{isMac ? '⌥⇧⌘S' : 'Ctrl+Alt+Shift+S'}</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(() => onDownload?.('image/png'))}
                  data-testid="menu-file-export-png"
                >
                  <div className={styles.itemLabelGroup}>
                    <FileImage size={13} className={styles.itemIcon} />
                    <span>Export as PNG</span>
                  </div>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(() => onDownload?.('image/jpeg'))}
                  data-testid="menu-file-export-jpeg"
                >
                  <div className={styles.itemLabelGroup}>
                    <FileImage size={13} className={styles.itemIcon} />
                    <span>Export as JPEG</span>
                  </div>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(() => onDownload?.('image/webp'))}
                  data-testid="menu-file-export-webp"
                >
                  <div className={styles.itemLabelGroup}>
                    <FileImage size={13} className={styles.itemIcon} />
                    <span>Export as WEBP</span>
                  </div>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onExportPsd || onSaveProjectAs)}
                  data-testid="menu-file-export-psd"
                >
                  <div className={styles.itemLabelGroup}>
                    <Files size={13} className={styles.itemIcon} />
                    <span>Export as PSD</span>
                  </div>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onExportTemplateJson)}
                  data-testid="menu-file-export-template-json"
                >
                  <div className={styles.itemLabelGroup}>
                    <FileText size={13} className={styles.itemIcon} />
                    <span>Export as Template JSON</span>
                  </div>
                </button>

                {onExportSvg && (
                  <button
                    type="button"
                    className={styles.dropdownItem}
                    disabled={!hasImage}
                    onClick={() => handleItemClick(onExportSvg)}
                    data-testid="menu-file-export-svg"
                  >
                    <div className={styles.itemLabelGroup}>
                      <FileImage size={13} className={styles.itemIcon} />
                      <span>Export as SVG</span>
                    </div>
                  </button>
                )}

                <div className={styles.dropdownDivider} />

                {canReset && (
                  <button
                    type="button"
                    className={styles.dropdownItem}
                    onClick={() => handleItemClick(onResetOriginal)}
                  >
                    <div className={styles.itemLabelGroup}>
                      <RotateCcw size={13} className={styles.itemIcon} />
                      <span>Reset to Original</span>
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onCloseDocument)}
                  data-testid="menu-file-close"
                >
                  <div className={styles.itemLabelGroup}>
                    <X size={13} className={styles.itemIcon} />
                    <span>Close Document</span>
                  </div>
                  <span className={styles.shortcutBadge}>Ctrl+W</span>
                </button>
              </div>
            )}
          </div>

          {/* EDIT MENU */}
          <div className={styles.menuItemContainer}>
            <button
              type="button"
              className={`${styles.menuButton} ${activeMenu === 'edit' ? styles.menuButtonActive : ''}`}
              onClick={() => handleToggleMenu('edit')}
              data-testid="menu-btn-edit"
              aria-expanded={activeMenu === 'edit'}
            >
              <span>Edit</span>
              <ChevronDown size={11} className={styles.menuChevron} />
            </button>

            {activeMenu === 'edit' && (
              <div className={styles.dropdownPopover} role="menu" data-testid="dropdown-menu-edit">
                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!canUndo}
                  onClick={() => handleItemClick(onUndo)}
                  data-testid="menu-edit-undo"
                >
                  <div className={styles.itemLabelGroup}>
                    <Undo2 size={13} className={styles.itemIcon} />
                    <span>Undo</span>
                  </div>
                  <span className={styles.shortcutBadge}>Ctrl+Z</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!canRedo}
                  onClick={() => handleItemClick(onRedo)}
                  data-testid="menu-edit-redo"
                >
                  <div className={styles.itemLabelGroup}>
                    <Redo2 size={13} className={styles.itemIcon} />
                    <span>Redo</span>
                  </div>
                  <span className={styles.shortcutBadge}>Ctrl+Y</span>
                </button>

                <div className={styles.dropdownDivider} />

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage || !canCopy}
                  onClick={() => handleItemClick(onCut)}
                  data-testid="menu-edit-cut"
                >
                  <div className={styles.itemLabelGroup}>
                    <Scissors size={13} className={styles.itemIcon} />
                    <span>Cut</span>
                  </div>
                  <span className={styles.shortcutBadge}>Ctrl+X</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage || !canCopy}
                  onClick={() => handleItemClick(onCopy)}
                  data-testid="menu-edit-copy"
                >
                  <div className={styles.itemLabelGroup}>
                    <Copy size={13} className={styles.itemIcon} />
                    <span>Copy</span>
                  </div>
                  <span className={styles.shortcutBadge}>Ctrl+C</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onCopyMerged)}
                  data-testid="menu-edit-copy-merged"
                >
                  <div className={styles.itemLabelGroup}>
                    <Copy size={13} className={styles.itemIcon} />
                    <span>Copy Merged</span>
                  </div>
                  <span className={styles.shortcutBadge}>Ctrl+Shift+C</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!canPaste}
                  onClick={() => handleItemClick(onPaste)}
                  data-testid="menu-edit-paste"
                >
                  <div className={styles.itemLabelGroup}>
                    <Clipboard size={13} className={styles.itemIcon} />
                    <span>Paste</span>
                  </div>
                  <span className={styles.shortcutBadge}>Ctrl+V</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onDuplicateLayer)}
                  data-testid="menu-edit-duplicate"
                >
                  <div className={styles.itemLabelGroup}>
                    <Copy size={13} className={styles.itemIcon} />
                    <span>Duplicate Layer</span>
                  </div>
                  <span className={styles.shortcutBadge}>Ctrl+J</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onFreeTransform)}
                  data-testid="menu-edit-free-transform"
                >
                  <div className={styles.itemLabelGroup}>
                    <Maximize2 size={13} className={styles.itemIcon} />
                    <span>Free Transform</span>
                  </div>
                  <span className={styles.shortcutBadge}>{isMac ? '⌘T' : 'Ctrl+T'}</span>
                </button>

                <div className={styles.dropdownDivider} />

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage || !activeSelection}
                  onClick={() => handleItemClick(onDeleteSelectedPixels)}
                  data-testid="menu-edit-clear"
                >
                  <div className={styles.itemLabelGroup}>
                    <Trash2 size={13} className={styles.itemIcon} />
                    <span>Clear Selection</span>
                  </div>
                  <span className={styles.shortcutBadge}>Delete</span>
                </button>

                <div className={styles.dropdownDivider} />

                <button
                  type="button"
                  className={styles.dropdownItem}
                  onClick={() => handleItemClick(onOpenPreferences)}
                  data-testid="menu-edit-preferences"
                >
                  <div className={styles.itemLabelGroup}>
                    <Settings size={13} className={styles.itemIcon} />
                    <span>Preferences...</span>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* IMAGE MENU */}
          <div className={styles.menuItemContainer}>
            <button
              type="button"
              className={`${styles.menuButton} ${activeMenu === 'image' ? styles.menuButtonActive : ''}`}
              onClick={() => handleToggleMenu('image')}
              data-testid="menu-btn-image"
              aria-expanded={activeMenu === 'image'}
            >
              <span>Image</span>
              <ChevronDown size={11} className={styles.menuChevron} />
            </button>

            {activeMenu === 'image' && (
              <div
                className={styles.dropdownPopover}
                style={{ overflow: 'visible', minWidth: '248px' }}
                role="menu"
                data-testid="dropdown-menu-image"
              >
                {/* 1. Mode -> */}
                <div
                  className={styles.submenuContainer}
                  onMouseEnter={() => setOpenImageSubmenu('mode')}
                  onMouseLeave={() => setOpenImageSubmenu((prev) => (prev === 'mode' ? null : prev))}
                >
                  <button
                    type="button"
                    className={styles.dropdownItem}
                    onClick={() => setOpenImageSubmenu((prev) => (prev === 'mode' ? null : 'mode'))}
                    aria-haspopup="menu"
                    aria-expanded={openImageSubmenu === 'mode'}
                    data-testid="menu-image-mode"
                  >
                    <div className={styles.itemLabelGroup}>
                      <Palette size={14} className={styles.purpleItemIcon} />
                      <span>Mode</span>
                    </div>
                    <ChevronRight size={13} className={styles.submenuArrow} />
                  </button>
                  {openImageSubmenu === 'mode' && (
                    <div className={styles.submenuFlyout} role="menu" data-testid="submenu-image-mode">
                      <button
                        type="button"
                        className={styles.dropdownItem}
                        onClick={() => setActiveMenu(null)}
                        data-testid="menu-image-mode-rgb"
                      >
                        <span>RGB</span>
                        <Check size={13} className={styles.checkIcon} />
                      </button>
                    </div>
                  )}
                </div>

                {/* 2. Bit Depth -> */}
                <div
                  className={styles.submenuContainer}
                  onMouseEnter={() => setOpenImageSubmenu('bit-depth')}
                  onMouseLeave={() => setOpenImageSubmenu((prev) => (prev === 'bit-depth' ? null : prev))}
                >
                  <button
                    type="button"
                    className={styles.dropdownItem}
                    onClick={() => setOpenImageSubmenu((prev) => (prev === 'bit-depth' ? null : 'bit-depth'))}
                    aria-haspopup="menu"
                    aria-expanded={openImageSubmenu === 'bit-depth'}
                    data-testid="menu-image-bit-depth"
                  >
                    <div className={styles.itemLabelGroup}>
                      <Layers size={14} className={styles.purpleItemIcon} />
                      <span>Bit Depth</span>
                    </div>
                    <ChevronRight size={13} className={styles.submenuArrow} />
                  </button>
                  {openImageSubmenu === 'bit-depth' && (
                    <div className={styles.submenuFlyout} role="menu" data-testid="submenu-image-bit-depth">
                      <button
                        type="button"
                        className={styles.dropdownItem}
                        onClick={() => setActiveMenu(null)}
                        data-testid="menu-image-depth-8"
                      >
                        <span>8 Bits/Channel</span>
                        <Check size={13} className={styles.checkIcon} />
                      </button>
                    </div>
                  )}
                </div>

                {/* 3. Divider */}
                <div className={styles.dropdownDivider} />

                {/* 4. Brightness / Contrast... */}
                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onMouseEnter={() => setOpenImageSubmenu(null)}
                  onClick={() => handleItemClick(() => onOpenAdjustment?.('brightness'))}
                  data-testid="menu-image-adj-brightness"
                >
                  <div className={styles.itemLabelGroup}>
                    <Sun size={14} className={styles.itemIcon} />
                    <span>Brightness / Contrast...</span>
                  </div>
                </button>

                {/* 5. Hue / Saturation... */}
                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onMouseEnter={() => setOpenImageSubmenu(null)}
                  onClick={() => handleItemClick(() => onOpenAdjustment?.('hue'))}
                  data-testid="menu-image-adj-hue"
                >
                  <div className={styles.itemLabelGroup}>
                    <Palette size={14} className={styles.itemIcon} />
                    <span>Hue / Saturation...</span>
                  </div>
                </button>

                {/* 6. Grayscale */}
                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onMouseEnter={() => setOpenImageSubmenu(null)}
                  onClick={() => handleItemClick(() => onOpenAdjustment?.('grayscale'))}
                  data-testid="menu-image-adj-grayscale"
                >
                  <div className={styles.itemLabelGroup}>
                    <Contrast size={14} className={styles.itemIcon} />
                    <span>Grayscale</span>
                  </div>
                </button>

                {/* 7. Invert */}
                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onMouseEnter={() => setOpenImageSubmenu(null)}
                  onClick={() => handleItemClick(() => onOpenAdjustment?.('invert'))}
                  data-testid="menu-image-adj-invert"
                >
                  <div className={styles.itemLabelGroup}>
                    <Square size={14} className={styles.itemIcon} />
                    <span>Invert</span>
                  </div>
                </button>

                {/* 8. Divider */}
                <div className={styles.dropdownDivider} />

                {/* 9. Image Size... */}
                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onMouseEnter={() => setOpenImageSubmenu(null)}
                  onClick={() => handleItemClick(() => onToolSelect?.('resize'))}
                  data-testid="menu-image-resize"
                >
                  <div className={styles.itemLabelGroup}>
                    <Scaling size={14} className={styles.itemIcon} />
                    <span>Image Size...</span>
                  </div>
                  <span className={styles.shortcutBadge}>{isMac ? 'Option+Cmd+I' : 'Ctrl+Alt+I'}</span>
                </button>

                {/* 10. Canvas Size... */}
                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onMouseEnter={() => setOpenImageSubmenu(null)}
                  onClick={() => handleItemClick(() => onToolSelect?.('canvas'))}
                  data-testid="menu-image-canvas-size"
                >
                  <div className={styles.itemLabelGroup}>
                    <Crop size={14} className={styles.itemIcon} />
                    <span>Canvas Size...</span>
                  </div>
                  <span className={styles.shortcutBadge}>{isMac ? 'Option+Cmd+C' : 'Ctrl+Alt+C'}</span>
                </button>

                {/* 11. Canvas Background... */}
                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onMouseEnter={() => setOpenImageSubmenu(null)}
                  onClick={() => handleItemClick(onCanvasBackground)}
                  data-testid="menu-image-canvas-bg"
                >
                  <div className={styles.itemLabelGroup}>
                    <Square size={14} className={styles.itemIcon} style={{ strokeDasharray: '3 2' }} />
                    <span>Canvas Background...</span>
                  </div>
                </button>

                {/* 12. Trim... */}
                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onMouseEnter={() => setOpenImageSubmenu(null)}
                  onClick={() => handleItemClick(onTrimTransparent)}
                  data-testid="menu-image-trim-transparent"
                >
                  <div className={styles.itemLabelGroup}>
                    <Scissors size={14} className={styles.itemIcon} />
                    <span>Trim...</span>
                  </div>
                </button>

                {/* 12b. Remove Background */}
                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage || isRemovingBg}
                  onMouseEnter={() => setOpenImageSubmenu(null)}
                  onClick={() => handleItemClick(onRemoveBackground)}
                  data-testid="menu-image-remove-bg"
                >
                  <div className={styles.itemLabelGroup}>
                    <Sparkles size={14} className={styles.purpleItemIcon} />
                    <span>{isRemovingBg ? 'Removing Background…' : 'Remove Background'}</span>
                  </div>
                </button>

                {/* 13. Divider */}
                <div className={styles.dropdownDivider} />

                {/* 14. Transform -> */}
                <div
                  className={styles.submenuContainer}
                  onMouseEnter={() => setOpenImageSubmenu('transform')}
                  onMouseLeave={() => setOpenImageSubmenu((prev) => (prev === 'transform' ? null : prev))}
                >
                  <button
                    type="button"
                    className={styles.dropdownItem}
                    onClick={() => setOpenImageSubmenu((prev) => (prev === 'transform' ? null : 'transform'))}
                    aria-haspopup="menu"
                    aria-expanded={openImageSubmenu === 'transform'}
                    data-testid="menu-image-transform-parent"
                  >
                    <div className={styles.itemLabelGroup}>
                      <Move size={14} className={styles.purpleItemIcon} />
                      <span>Transform</span>
                    </div>
                    <ChevronRight size={13} className={styles.submenuArrow} />
                  </button>
                  {openImageSubmenu === 'transform' && (
                    <div className={styles.submenuFlyout} role="menu" data-testid="submenu-image-transform">
                      <button
                        type="button"
                        className={styles.dropdownItem}
                        disabled={!hasImage || !selectedLayerId}
                        onClick={() => handleItemClick(onFreeTransform)}
                        data-testid="menu-image-transform"
                      >
                        <div className={styles.itemLabelGroup}>
                          <Move size={13} className={styles.itemIcon} />
                          <span>Free Transform</span>
                        </div>
                        <span className={styles.shortcutBadge}>{isMac ? 'Cmd+T' : 'Ctrl+T'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* 15. Divider */}
                <div className={styles.dropdownDivider} />

                {/* 16. Image Resolution... */}
                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onMouseEnter={() => setOpenImageSubmenu(null)}
                  onClick={() => handleItemClick(onImageResolution)}
                  data-testid="menu-image-resolution"
                >
                  <div className={styles.itemLabelGroup}>
                    <Sliders size={14} className={styles.itemIcon} />
                    <span>Image Resolution...</span>
                  </div>
                </button>

                {/* 17. Image Information... */}
                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onMouseEnter={() => setOpenImageSubmenu(null)}
                  onClick={() => handleItemClick(onShowImageInfo)}
                  data-testid="menu-image-info"
                >
                  <div className={styles.itemLabelGroup}>
                    <Info size={14} className={styles.itemIcon} />
                    <span>Image Information...</span>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* LAYER MENU */}
          <div className={styles.menuItemContainer}>
            <button
              type="button"
              className={`${styles.menuButton} ${activeMenu === 'layer' ? styles.menuButtonActive : ''}`}
              onClick={() => handleToggleMenu('layer')}
              data-testid="menu-btn-layer"
              aria-expanded={activeMenu === 'layer'}
            >
              <span>Layer</span>
              <ChevronDown size={11} className={styles.menuChevron} />
            </button>

            {activeMenu === 'layer' && (
              <div className={styles.dropdownPopover} role="menu" data-testid="dropdown-menu-layer">
                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onAddBlankLayer)}
                  data-testid="menu-layer-new"
                >
                  <div className={styles.itemLabelGroup}>
                    <Square size={13} className={styles.itemIcon} />
                    <span>New Blank Layer</span>
                  </div>
                  <span className={styles.shortcutBadge}>Ctrl+Shift+N</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onAddTextLayer)}
                  data-testid="menu-layer-add-text"
                >
                  <div className={styles.itemLabelGroup}>
                    <Type size={13} className={styles.itemIcon} />
                    <span>New Text Layer</span>
                  </div>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(() => onAddShapeLayer?.('rect'))}
                  data-testid="menu-layer-add-shape"
                >
                  <div className={styles.itemLabelGroup}>
                    <Square size={13} className={styles.itemIcon} />
                    <span>New Shape Layer</span>
                  </div>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onGroupSelected)}
                  data-testid="menu-layer-group"
                >
                  <div className={styles.itemLabelGroup}>
                    <Folder size={13} className={styles.itemIcon} />
                    <span>Group Layers</span>
                  </div>
                  <span className={styles.shortcutBadge}>Ctrl+G</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onUngroup)}
                  data-testid="menu-layer-ungroup"
                >
                  <div className={styles.itemLabelGroup}>
                    <FolderMinus size={13} className={styles.itemIcon} />
                    <span>Ungroup Layers</span>
                  </div>
                  <span className={styles.shortcutBadge}>Ctrl+Shift+G</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onDuplicateLayer)}
                  data-testid="menu-layer-duplicate"
                >
                  <div className={styles.itemLabelGroup}>
                    <Copy size={13} className={styles.itemIcon} />
                    <span>Duplicate Layer</span>
                  </div>
                  <span className={styles.shortcutBadge}>Ctrl+J</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onDeleteLayer)}
                  data-testid="menu-layer-delete"
                >
                  <div className={styles.itemLabelGroup}>
                    <Trash2 size={13} className={styles.itemIcon} />
                    <span>Delete Layer</span>
                  </div>
                  <span className={styles.shortcutBadge}>Delete</span>
                </button>

                <div className={styles.dropdownDivider} />

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onBringToFront)}
                  data-testid="menu-layer-front"
                >
                  <span>Bring to Front</span>
                  <span className={styles.shortcutBadge}>Ctrl+Shift+]</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onMoveUp)}
                  data-testid="menu-layer-up"
                >
                  <span>Move Up</span>
                  <span className={styles.shortcutBadge}>&#123;</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onMoveDown)}
                  data-testid="menu-layer-down"
                >
                  <span>Move Down</span>
                  <span className={styles.shortcutBadge}>&#125;</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onSendToBack)}
                  data-testid="menu-layer-back"
                >
                  <span>Send to Back</span>
                  <span className={styles.shortcutBadge}>Ctrl+Shift+[</span>
                </button>

                <div className={styles.dropdownDivider} />

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onToggleClippingMask)}
                  data-testid="menu-layer-clipping"
                >
                  <span>{isCurrentLayerClipped ? 'Release Clipping Mask' : 'Create Clipping Mask'}</span>
                  <span className={styles.shortcutBadge}>Ctrl+Alt+G</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onAddLayerMask)}
                  data-testid="menu-layer-mask"
                >
                  <span>Add Layer Mask</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onOpenBlendingOptions)}
                  data-testid="menu-layer-blending"
                >
                  <span>Blending Options...</span>
                </button>

                <div className={styles.dropdownDivider} />

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onMergeLayers)}
                  data-testid="menu-layer-merge"
                >
                  <span>Merge Layers</span>
                  <span className={styles.shortcutBadge}>Ctrl+E</span>
                </button>
              </div>
            )}
          </div>

          {/* SELECT MENU */}
          <div className={styles.menuItemContainer}>
            <button
              type="button"
              className={`${styles.menuButton} ${activeMenu === 'select' ? styles.menuButtonActive : ''}`}
              onClick={() => handleToggleMenu('select')}
              data-testid="menu-btn-select"
              aria-expanded={activeMenu === 'select'}
            >
              <span>Select</span>
              <ChevronDown size={11} className={styles.menuChevron} />
            </button>

            {activeMenu === 'select' && (
              <div className={styles.dropdownPopover} role="menu" data-testid="dropdown-menu-select">
                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onSelectAll)}
                  data-testid="menu-select-all"
                >
                  <span>Select All</span>
                  <span className={styles.shortcutBadge}>Ctrl+A</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage}
                  onClick={() => handleItemClick(onSelectAllLayers)}
                  data-testid="menu-select-all-layers"
                >
                  <span>Select All Layers</span>
                  <span className={styles.shortcutBadge}>Ctrl+Alt+A</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage || (!activeSelection && (!selectedLayerIds || selectedLayerIds.length === 0) && !selectedLayerId)}
                  onClick={() => handleItemClick(onDeselect)}
                  data-testid="menu-select-deselect"
                >
                  <span>Deselect</span>
                  <span className={styles.shortcutBadge}>Ctrl+D</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage || ((!selectedLayerIds || selectedLayerIds.length === 0) && !selectedLayerId)}
                  onClick={() => handleItemClick(onDeselectLayers)}
                  data-testid="menu-select-deselect-layers"
                >
                  <span>Deselect Layers</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage || !activeSelection}
                  onClick={() => handleItemClick(onInvertSelection)}
                  data-testid="menu-select-invert"
                  onMouseEnter={() => setOpenSelectSubmenu(null)}
                >
                  <span>Inverse</span>
                  <span className={styles.shortcutBadge}>Ctrl+Shift+I</span>
                </button>

                <div
                  ref={selectModifyAnchorRef}
                  className={styles.submenuContainer}
                  onMouseEnter={() => {
                    if (hasImage && activeSelection) openModifySubmenu();
                  }}
                  onMouseLeave={scheduleCloseModifySubmenu}
                >
                  <button
                    type="button"
                    className={styles.dropdownItem}
                    disabled={!hasImage || !activeSelection}
                    onClick={() => {
                      if (!hasImage || !activeSelection) return;
                      if (openSelectSubmenu === 'modify') {
                        clearSelectSubmenuTimer();
                        setOpenSelectSubmenu(null);
                      } else {
                        openModifySubmenu();
                      }
                    }}
                    aria-haspopup="menu"
                    aria-expanded={openSelectSubmenu === 'modify'}
                    data-testid="menu-select-modify"
                  >
                    <span>Modify</span>
                    <ChevronRight size={13} className={styles.submenuArrow} />
                  </button>

                  {openSelectSubmenu === 'modify' && (() => {
                    const flyoutEl = (
                      <div
                        className={`${styles.submenuFlyout} ${styles.submenuFlyoutPortal}`}
                        role="menu"
                        data-testid="submenu-select-modify"
                        style={{
                          top: selectModifyPos.top,
                          left: selectModifyPos.left,
                        }}
                        onMouseEnter={clearSelectSubmenuTimer}
                        onMouseLeave={scheduleCloseModifySubmenu}
                      >
                        <button
                          type="button"
                          role="menuitem"
                          className={styles.dropdownItem}
                          disabled={!hasImage || !activeSelection}
                          onClick={() => openModifyDialog('expand')}
                          data-testid="menu-select-modify-expand"
                        >
                          <span>Expand...</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className={styles.dropdownItem}
                          disabled={!hasImage || !activeSelection}
                          onClick={() => openModifyDialog('contract')}
                          data-testid="menu-select-modify-contract"
                        >
                          <span>Contract...</span>
                        </button>
                      </div>
                    );
                    if (typeof document !== 'undefined' && document.body) {
                      return createPortal(flyoutEl, document.body);
                    }
                    return flyoutEl;
                  })()}
                </div>

                <div className={styles.dropdownDivider} />

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage || !activeSelection}
                  onClick={() => handleItemClick(onTransformSelection)}
                  data-testid="menu-select-transform"
                  onMouseEnter={() => setOpenSelectSubmenu(null)}
                >
                  <span>Transform Selection</span>
                </button>

                <div className={styles.dropdownDivider} />

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={!hasImage || !activeSelection}
                  onClick={() => handleItemClick(onConvertSelectionToMask)}
                  data-testid="menu-select-mask"
                  onMouseEnter={() => setOpenSelectSubmenu(null)}
                >
                  <span>Create Mask from Selection</span>
                </button>
              </div>
            )}
          </div>

          {/* FILTERS MENU */}
          <div className={styles.menuItemContainer}>
            <button
              type="button"
              className={`${styles.menuButton} ${activeMenu === 'filters' ? styles.menuButtonActive : ''}`}
              onClick={() => handleToggleMenu('filters')}
              data-testid="menu-btn-filters"
              aria-expanded={activeMenu === 'filters'}
            >
              <span>Filter</span>
              <ChevronDown size={11} className={styles.menuChevron} />
            </button>

            {activeMenu === 'filters' && (
              <div
                className={styles.dropdownPopover}
                style={{ maxHeight: '420px', overflowY: 'auto', minWidth: '240px' }}
                role="menu"
                data-testid="dropdown-menu-filters"
              >
                {filterCategories.map((cat, idx) => (
                  <div key={cat}>
                    {idx > 0 && <div className={styles.dropdownDivider} />}
                    <div className={styles.subCategoryHeader}>{cat}</div>
                    {FILTER_ITEMS.filter((f) => f.category === cat).map((filter) => (
                      <button
                        key={filter.id}
                        type="button"
                        className={styles.dropdownItem}
                        disabled={!hasImage}
                        onClick={() => handleItemClick(() => onOpenFilter?.(filter))}
                        data-testid={`menu-filter-${filter.id}`}
                      >
                        <span>{filter.label}</span>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* AI TOOLS MENU */}
          <div className={styles.menuItemContainer}>
            <button
              type="button"
              className={`${styles.menuButton} ${styles.aiMenuBtn} ${activeMenu === 'ai-tools' ? styles.menuButtonActive : ''}`}
              onClick={() => handleToggleMenu('ai-tools')}
              data-testid="menu-btn-ai-tools"
              aria-expanded={activeMenu === 'ai-tools'}
            >
              <Sparkles size={13} className={styles.purpleItemIcon} />
              <span>AI Tools</span>
              <ChevronDown size={11} className={styles.menuChevron} />
            </button>

            {activeMenu === 'ai-tools' && (
              <div
                className={`${styles.dropdownPopover} ${styles.aiDropdownPopover}`}
                role="menu"
                data-testid="dropdown-menu-ai-tools"
              >
                <div className={styles.aiMenuHeader}>
                  <Sparkles size={12} />
                  <span>AI Image Tools</span>
                </div>

                {AI_IMAGE_TOOLS.map((tool) => {
                  const Icon =
                    tool.id === 'remove-background'
                      ? Scissors
                      : tool.id === 'object-removal'
                        ? Eraser
                        : tool.id === 'image-extender'
                          ? Maximize2
                          : Wand2;
                  const isInteractiveTool = tool.available || tool.id === 'object-removal';
                  const isItemDisabled =
                    !isInteractiveTool ||
                    !hasImage ||
                    (tool.id === 'remove-background' && isRemovingBg);
                  const statusClass =
                    tool.status === 'Available'
                      ? styles.aiStatusAvailable
                      : tool.status === 'API Required'
                        ? styles.aiStatusApiRequired
                        : styles.aiStatusComingSoon;

                  return (
                    <button
                      key={tool.id}
                      type="button"
                      role="menuitem"
                      disabled={isItemDisabled}
                      aria-disabled={isItemDisabled}
                      className={styles.aiToolItem}
                      data-testid={`menu-ai-tool-${tool.id}`}
                      onClick={() => {
                        if (isItemDisabled) return;
                        if (tool.id === 'remove-background') {
                          handleItemClick(onRemoveBackground);
                        } else if (tool.id === 'object-removal') {
                          handleItemClick(onStartObjectRemoval);
                        }
                      }}
                    >
                      <div className={`${styles.aiToolIconBox} ${!tool.available ? styles.aiToolIconBoxMuted : ''}`}>
                        <Icon size={15} />
                      </div>
                      <div className={styles.aiToolBody}>
                        <div className={styles.aiToolTopRow}>
                          <span className={styles.aiToolTitle}>
                            {tool.id === 'remove-background' && isRemovingBg ? 'Removing Background…' : tool.name}
                          </span>
                          <span className={`${styles.aiStatusBadge} ${statusClass}`}>{tool.status}</span>
                        </div>
                        <span className={styles.aiToolDesc}>{tool.description}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* VIEW MENU */}
          <div className={styles.menuItemContainer}>
            <button
              type="button"
              className={`${styles.menuButton} ${activeMenu === 'view' ? styles.menuButtonActive : ''}`}
              onClick={() => handleToggleMenu('view')}
              data-testid="menu-btn-view"
              aria-expanded={activeMenu === 'view'}
            >
              <span>View</span>
              <ChevronDown size={11} className={styles.menuChevron} />
            </button>

            {activeMenu === 'view' && (
              <div className={styles.dropdownPopover} role="menu" data-testid="dropdown-menu-view">
                <button
                  type="button"
                  className={styles.dropdownItem}
                  onClick={() => handleItemClick(() => onZoomChange?.(Math.min(zoom * 1.25, 5)))}
                  data-testid="menu-view-zoomin"
                >
                  <span>Zoom In</span>
                  <span className={styles.shortcutBadge}>Ctrl++</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  onClick={() => handleItemClick(() => onZoomChange?.(Math.max(zoom / 1.25, 0.1)))}
                  data-testid="menu-view-zoomout"
                >
                  <span>Zoom Out</span>
                  <span className={styles.shortcutBadge}>Ctrl+-</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  onClick={() => handleItemClick(onFitScreen)}
                  data-testid="menu-view-fitscreen"
                >
                  <span>Fit on Screen</span>
                  <span className={styles.shortcutBadge}>Ctrl+0</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  onClick={() => handleItemClick(() => onZoomChange?.(1))}
                  data-testid="menu-view-100"
                >
                  <span>100% Zoom</span>
                  <span className={styles.shortcutBadge}>Ctrl+1</span>
                </button>

                <div className={styles.dropdownDivider} />

                <button
                  type="button"
                  className={styles.dropdownItem}
                  onClick={() => handleItemClick(onToggleRulers)}
                  data-testid="menu-view-rulers"
                >
                  <div className={styles.itemLabelGroup}>
                    {showRulers && <Check size={12} className={styles.itemIcon} />}
                    <span style={{ marginLeft: showRulers ? 0 : 20 }}>Rulers</span>
                  </div>
                  <span className={styles.shortcutBadge}>Ctrl+R</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  onClick={() => handleItemClick(onToggleGuides)}
                  data-testid="menu-view-guides"
                >
                  <div className={styles.itemLabelGroup}>
                    {showGuides && <Check size={12} className={styles.itemIcon} />}
                    <span style={{ marginLeft: showGuides ? 0 : 20 }}>Guides</span>
                  </div>
                  <span className={styles.shortcutBadge}>Ctrl+;</span>
                </button>

                <div className={styles.dropdownDivider} />
                <button
                  type="button"
                  className={styles.dropdownItem}
                  onClick={() => handleItemClick(() => onOpenShortcutsModal?.())}
                  data-testid="menu-item-keyboard-shortcuts"
                >
                  <div className={styles.itemLabelGroup}>
                    <HelpCircle size={13} className={styles.itemIcon} />
                    <span>Keyboard Shortcuts...</span>
                  </div>
                  <span className={styles.shortcutBadge}>Ctrl+/</span>
                </button>
              </div>
            )}
          </div>

          {/* TEMPLATES MENU */}
          <div className={styles.menuItemContainer}>
            <button
              type="button"
              className={`${styles.menuButton} ${isTemplatesOpen ? styles.menuButtonActive : ''}`}
              onClick={() => {
                setActiveMenu(null);
                onOpenTemplates?.();
              }}
              data-testid="menu-btn-templates"
              aria-expanded={isTemplatesOpen}
            >
              <span>Templates</span>
            </button>
          </div>

          {/* ASSETS MENU */}
          <div className={styles.menuItemContainer}>
            <button
              type="button"
              className={`${styles.menuButton} ${isAssetsOpen ? styles.menuButtonActive : ''}`}
              onClick={() => {
                setActiveMenu(null);
                onToggleAssets?.();
              }}
              data-testid="menu-btn-assets"
              aria-expanded={isAssetsOpen}
            >
              <span>Assets</span>
            </button>
          </div>

          {/* ABOUT US & LEGAL MENU */}
          <div className={styles.menuItemContainer}>
            <button
              type="button"
              className={`${styles.menuButton} ${activeMenu === 'about' ? styles.menuButtonActive : ''}`}
              onClick={() => handleToggleMenu('about')}
              data-testid="menu-btn-about"
              aria-expanded={activeMenu === 'about'}
            >
              <span>About Us</span>
            </button>

            {activeMenu === 'about' && (
              <div className={styles.dropdownPopover} role="menu" data-testid="dropdown-menu-about">
                {INFO_MENU_ITEMS.map((item) => {
                  const IconMap = {
                    info: Info,
                    shield: ShieldCheck,
                    file: FileText,
                    cookie: Cookie,
                    alert: AlertTriangle,
                    mail: Mail,
                    sliders: SlidersHorizontal,
                  };
                  const ItemIcon = IconMap[item.icon] || Info;
                  return (
                    <Fragment key={item.id}>
                      {item.dividerBefore && <div className={styles.dropdownDivider} />}
                      <button
                        type="button"
                        role="menuitem"
                        className={styles.dropdownItem}
                        onClick={() => {
                          setActiveMenu(null);
                          setActiveInfoPage(item.id);
                        }}
                        data-testid={`menu-about-${item.id}`}
                      >
                        <div className={styles.itemLabelGroup}>
                          <ItemIcon size={13} className={styles.itemIcon} />
                          <span>{item.label}</span>
                        </div>
                      </button>
                    </Fragment>
                  );
                })}
              </div>
            )}
          </div>
        </nav>
      </div>

      {/* -------------------------------------------------------------
          RIGHT SECTION: Undo, Redo, Zoom %, Fit, Fullscreen, Pan, Add Image, Download
          ------------------------------------------------------------- */}
      <div className={styles.rightSection}>
        {/* Undo */}
        <button
          type="button"
          className={styles.iconBtn}
          disabled={!hasImage || !canUndo}
          onClick={onUndo}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
          data-testid="top-undo-btn"
        >
          <Undo2 size={15} />
        </button>

        {/* Redo */}
        <button
          type="button"
          className={styles.iconBtn}
          disabled={!hasImage || !canRedo}
          onClick={onRedo}
          title="Redo (Ctrl+Y)"
          aria-label="Redo"
          data-testid="top-redo-btn"
        >
          <Redo2 size={15} />
        </button>

        <div className={styles.vSeparator} aria-hidden="true" style={{ margin: '0 4px' }} />

        {/* Zoom Dropdown */}
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            className={styles.zoomDropdownTrigger}
            onClick={() => setZoomMenuOpen((p) => !p)}
            title="Zoom percentage"
            data-testid="top-zoom-trigger"
          >
            <span>{Math.round(zoom * 100)}%</span>
            <ChevronDown size={11} />
          </button>

          {zoomMenuOpen && (
            <div className={styles.zoomDropdownMenu} role="menu" data-testid="top-zoom-menu">
              {ZOOM_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`${styles.zoomMenuItem} ${Math.round(zoom * 100) === Math.round(preset * 100) ? styles.zoomMenuActive : ''
                    }`}
                  onClick={() => {
                    onZoomChange?.(preset);
                    setZoomMenuOpen(false);
                  }}
                >
                  <span>{Math.round(preset * 100)}%</span>
                  {Math.round(zoom * 100) === Math.round(preset * 100) && <Check size={12} />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Fit to Screen */}
        <button
          type="button"
          className={styles.iconBtn}
          onClick={onFitScreen}
          title="Fit on Screen (Ctrl+0)"
          aria-label="Fit on Screen"
          data-testid="top-fit-screen-btn"
        >
          <Maximize size={15} />
        </button>

        {/* Fullscreen */}
        <button
          type="button"
          className={styles.iconBtn}
          onClick={handleToggleFullscreen}
          title="Toggle Fullscreen"
          aria-label="Toggle Fullscreen"
          data-testid="top-fullscreen-btn"
        >
          {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>

        {/* Hand / Pan Toggle */}
        <button
          type="button"
          className={`${styles.iconBtn} ${isPanActive ? styles.iconBtnActive : ''}`}
          onClick={onTogglePan}
          title="Hand Tool / Pan View (Space+Drag)"
          aria-label="Hand Tool"
          data-testid="top-hand-tool-btn"
        >
          <Hand size={15} />
        </button>

        {/* Light / Dark Theme Toggle */}
        <button
          type="button"
          className={styles.iconBtn}
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          data-testid="theme-toggle-btn"
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>

        <div className={styles.vSeparator} aria-hidden="true" style={{ margin: '0 4px' }} />

        {/* Add Image Layer */}
        <button
          type="button"
          className={styles.addImageBtn}
          disabled={!hasImage}
          onClick={onAddImageLayer}
          title="Add image as new layer"
          data-testid="top-add-image-btn"
        >
          <ImagePlus size={15} />
          <span>Add Image</span>
        </button>

        {/* Download Button */}
        <button
          type="button"
          className={styles.downloadBtn}
          disabled={!hasImage}
          onClick={() => onDownload?.('image/png')}
          title="Download edited image"
          data-testid="top-download-btn"
        >
          <Download size={15} />
          <span>Download</span>
        </button>

        {/* Authenticated User Account Menu */}
        {isAuthenticated && (
          <div className={styles.accountMenuContainer}>
            <button
              type="button"
              className={styles.accountAvatarBtn}
              onClick={() => {
                setLogoutError('');
                handleToggleMenu('account');
              }}
              title={displayName ? `${displayName} (${displayEmail})` : displayEmail || 'Account'}
              aria-label="Account menu"
              aria-expanded={activeMenu === 'account'}
              data-testid="account-menu-btn"
            >
              {photoURL ? (
                <img src={photoURL} alt={displayName || 'User'} className={styles.accountAvatarImg} />
              ) : avatarInitials ? (
                <span>{avatarInitials}</span>
              ) : (
                <User size={14} />
              )}
            </button>

            {activeMenu === 'account' && (
              <div
                className={styles.accountDropdown}
                role="menu"
                data-testid="account-menu-dropdown"
              >
                <div className={styles.accountHeader}>
                  {displayName && (
                    <span className={styles.accountName} data-testid="account-menu-name">
                      {displayName}
                    </span>
                  )}
                  {displayEmail && (
                    <span className={styles.accountEmail} data-testid="account-menu-email">
                      {displayEmail}
                    </span>
                  )}
                  <div className={styles.accountRoleRow}>
                    <span className={styles.accountRoleBadge} data-testid="account-menu-role">
                      {roleLabel}
                    </span>
                  </div>
                </div>

                {logoutError && (
                  <div className={styles.accountError} role="alert" data-testid="account-logout-error">
                    {logoutError}
                  </div>
                )}

                <div className={styles.dropdownDivider} />

                <button
                  type="button"
                  className={styles.dropdownItem}
                  onClick={() => handleItemClick(() => navigate(ROUTES.dashboard))}
                  data-testid="account-menu-dashboard"
                >
                  <div className={styles.itemLabelGroup}>
                    <LayoutDashboard size={13} className={styles.itemIcon} />
                    <span>My Dashboard</span>
                  </div>
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    className={styles.dropdownItem}
                    onClick={() => handleItemClick(() => navigate(ROUTES.admin))}
                    data-testid="account-menu-admin"
                  >
                    <div className={styles.itemLabelGroup}>
                      <ShieldCheck size={13} className={styles.itemIcon} />
                      <span>Admin Access</span>
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  className={styles.dropdownItem}
                  disabled={isLoggingOut}
                  onClick={handleLogout}
                  data-testid="account-menu-logout"
                >
                  <div className={styles.itemLabelGroup}>
                    <LogOut size={13} className={styles.itemIcon} />
                    <span>{isLoggingOut ? 'Logging out...' : 'Logout'}</span>
                  </div>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* MOBILE-ONLY RIGHT CONTROLS: Undo, Redo, Cloud Status & More (⋮) Menu */}
      <div className={styles.mobileRightControls}>
        <button
          type="button"
          className={styles.mobileIconBtn}
          disabled={!hasImage || !canUndo}
          onClick={onUndo}
          title="Undo"
          aria-label="Undo"
          data-testid="mobile-undo-btn"
        >
          <Undo2 size={17} />
        </button>
        <button
          type="button"
          className={styles.mobileIconBtn}
          disabled={!hasImage || !canRedo}
          onClick={onRedo}
          title="Redo"
          aria-label="Redo"
          data-testid="mobile-redo-btn"
        >
          <Redo2 size={17} />
        </button>
        <div className={styles.mobileCloudWrap}>
          <CloudStatusBadge compact />
        </div>
        {hasImage && onToggleLayers && (
          <button
            type="button"
            className={`${styles.mobileIconBtn} ${isLayersOpen ? styles.mobileIconBtnActive : ''}`}
            onClick={onToggleLayers}
            title="Layers"
            aria-label="Layers"
            aria-pressed={isLayersOpen}
            data-testid="mobile-layers-btn"
          >
            <Layers size={17} />
          </button>
        )}
        <button
          type="button"
          className={styles.mobileIconBtn}
          onClick={() => {
            setMobileMenuOpen(false);
            setMobileWorkspaceOpen((p) => !p);
          }}
          title="More Options"
          aria-label="More Options"
          aria-expanded={mobileWorkspaceOpen}
          data-testid="mobile-workspace-menu-btn"
        >
          <MoreVertical size={18} />
        </button>
      </div>

      <MobileHamburgerMenu
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        onSelectSidePanelTab={onSelectSidePanelTab}
        onToggleAssets={onToggleAssets}
        hasImage={hasImage}
        canUndo={canUndo}
        canRedo={canRedo}
        canCopy={canCopy}
        canPaste={canPaste}
        canReset={canReset}
        activeSelection={activeSelection}
        selectedLayerId={selectedLayerId}
        selectedLayerIds={selectedLayerIds}
        isCurrentLayerClipped={isCurrentLayerClipped}
        showRulers={showRulers}
        showGuides={showGuides}
        zoom={zoom}
        onNewBlankCanvas={onNewBlankCanvas}
        onTriggerUpload={onTriggerUpload}
        onOpenFile={onOpenFile}
        onSaveProject={onSaveProject}
        onSaveProjectAs={onSaveProjectAs}
        onExportPsd={onExportPsd}
        onExportTemplateJson={onExportTemplateJson}
        onOpenExportAs={onOpenExportAs}
        onAddImageLayer={onAddImageLayer}
        onDownload={onDownload}
        onResetOriginal={onResetOriginal}
        onCloseDocument={onCloseDocument}
        onUndo={onUndo}
        onRedo={onRedo}
        onCut={onCut}
        onCopy={onCopy}
        onCopyMerged={onCopyMerged}
        onPaste={onPaste}
        onFreeTransform={onFreeTransform}
        onRotate90CW={onRotate90CW}
        onRotate90CCW={onRotate90CCW}
        onRotate180={onRotate180}
        onFlipH={onFlipH}
        onFlipV={onFlipV}
        onSelectAll={onSelectAll}
        onDeselect={onDeselect}
        onInvertSelection={onInvertSelection}
        onTransformSelection={onTransformSelection}
        onOpenPreferences={onOpenPreferences}
        onOpenRecentProjects={() => navigate(ROUTES.dashboard)}
        onDeleteSelectedPixels={onDeleteSelectedPixels}
        onConvertSelectionToMask={onConvertSelectionToMask}
        onSelectAllLayers={onSelectAllLayers}
        onDeselectLayers={onDeselectLayers}
        onZoomChange={onZoomChange}
        onFitScreen={onFitScreen}
        onToggleRulers={onToggleRulers}
        onToggleGuides={onToggleGuides}
        onImageResolution={onImageResolution}
        onCanvasBackground={onCanvasBackground}
        onFlipCanvasH={onFlipCanvasH}
        onFlipCanvasV={onFlipCanvasV}
        onFitCanvasToContent={onFitCanvasToContent}
        onTrimTransparent={onTrimTransparent}
        onTrimWhite={onTrimWhite}
        onTrimTopLeft={onTrimTopLeft}
        onCropToSelection={onCropToSelection}
        onCropToDocumentBounds={onCropToDocumentBounds}
        onOpenAdjustment={onOpenAdjustment}
        onShowImageInfo={onShowImageInfo}
        onDuplicateDocument={onDuplicateDocument}
        onAddBlankLayer={onAddBlankLayer}
        onAddTextLayer={onAddTextLayer}
        onAddShapeLayer={onAddShapeLayer}
        onDuplicateLayer={onDuplicateLayer}
        onDeleteLayer={onDeleteLayer}
        onGroupSelected={onGroupSelected}
        onUngroup={onUngroup}
        onBringToFront={onBringToFront}
        onMoveUp={onMoveUp}
        onMoveDown={onMoveDown}
        onSendToBack={onSendToBack}
        onToggleClippingMask={onToggleClippingMask}
        onAddLayerMask={onAddLayerMask}
        onOpenBlendingOptions={onOpenBlendingOptions}
        onMergeLayers={onMergeLayers}
        onFlattenImage={onFlattenImage}
        onToolSelect={onToolSelect}
        onOpenFilter={onOpenFilter}
        onOpenShortcutsModal={onOpenShortcutsModal}
        onOpenInfoPage={(pageId) => setActiveInfoPage(pageId)}
      />

      <InfoModal
        activePage={activeInfoPage}
        onSelectPage={setActiveInfoPage}
        onClose={() => setActiveInfoPage(null)}
      />

      {selectModifyDialog && (
        <div
          className={styles.modifyDialogBackdrop}
          role="dialog"
          aria-modal="true"
          aria-labelledby="select-modify-dialog-title"
          data-testid="select-modify-dialog"
          onClick={() => setSelectModifyDialog(null)}
        >
          <form
            className={styles.modifyDialog}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirmModifyDialog}
          >
            <div className={styles.modifyDialogHeader}>
              <h3 id="select-modify-dialog-title" className={styles.modifyDialogTitle}>
                {selectModifyDialog.mode === 'contract' ? 'Contract Selection' : 'Expand Selection'}
              </h3>
              <button
                type="button"
                className={styles.modifyDialogClose}
                onClick={() => setSelectModifyDialog(null)}
                aria-label="Close dialog"
              >
                <X size={15} />
              </button>
            </div>
            <div className={styles.modifyDialogField}>
              <label htmlFor="select-modify-px-input" className={styles.modifyDialogLabel}>
                {selectModifyDialog.mode === 'contract' ? 'Contract by:' : 'Expand by:'}
              </label>
              <div className={styles.modifyDialogInputRow}>
                <input
                  id="select-modify-px-input"
                  type="number"
                  min="1"
                  max="2000"
                  step="1"
                  autoFocus
                  className={styles.modifyDialogInput}
                  value={modifyPxInput}
                  onChange={(e) => {
                    setModifyPxInput(e.target.value);
                    if (modifyError) setModifyError('');
                  }}
                  data-testid="select-modify-px-input"
                />
                <span className={styles.modifyDialogUnit}>px</span>
              </div>
              {modifyError && (
                <p className={styles.modifyDialogError} role="alert" data-testid="select-modify-error">
                  {modifyError}
                </p>
              )}
            </div>
            <div className={styles.modifyDialogActions}>
              <button
                type="button"
                className={styles.modifyDialogCancel}
                onClick={() => setSelectModifyDialog(null)}
                data-testid="select-modify-cancel-btn"
              >
                Cancel
              </button>
              <button
                type="submit"
                className={styles.modifyDialogApply}
                data-testid="select-modify-apply-btn"
              >
                OK
              </button>
            </div>
          </form>
        </div>
      )}

      <MobileWorkspaceMenu
        isOpen={mobileWorkspaceOpen}
        onClose={() => setMobileWorkspaceOpen(false)}
        hasImage={hasImage}
        zoom={zoom}
        onZoomChange={onZoomChange}
        onFitScreen={onFitScreen}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        isPanActive={isPanActive}
        onTogglePan={onTogglePan}
        theme={theme}
        onToggleTheme={onToggleTheme}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={onUndo}
        onRedo={onRedo}
        onAddImageLayer={onAddImageLayer}
        onDownload={onDownload}
        onOpenExportAs={onOpenExportAs}
      />
    </header>
  );
}

export default ApplicationMenuBar;


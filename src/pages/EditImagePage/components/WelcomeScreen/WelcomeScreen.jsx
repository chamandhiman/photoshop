import { useEffect, useState, useRef } from 'react';
import {
  Plus,
  FolderOpen,
  UploadCloud,
  Layers,
  ArrowRight,
  LayoutGrid,
  ShieldCheck,
  Image as ImageIcon,
  FileText,
  Share2,
  MapPin,
  Briefcase,
  FileCode,
  ChevronDown,
  Crown,
} from 'lucide-react';
import { isExternalFileDrag, extractFilesFromEvent } from '@/utils/dragDropHelpers';
import heroIllustration from '@/assets/images/photoshop-hero-illustration.png';
import { NewProjectModal } from './NewProjectModal';
import { TemplatesModal } from './TemplatesModal';
import { MobileImagePickerSheet } from '../MobileEditorPanel';
import { TemplatePreviewThumb, getTemplateThumbBackgroundStyle } from './TemplatePreviewThumb';
import { EDITABLE_TEMPLATES, TEMPLATE_CATEGORIES } from '../../utils/editableTemplates';
import { useAuth } from '@/auth/AuthContext';
import {
  listDeletedBuiltinTemplateIds,
  listPublishedTemplates,
  mergeTemplatesCatalog,
} from '@/services/dashboardService';
import styles from './WelcomeScreen.module.css';

const CATEGORY_ICONS = {
  All: LayoutGrid,
  Logo: ShieldCheck,
  Banner: ImageIcon,
  Flyer: FileText,
  'Social Media': Share2,
  Poster: MapPin,
  Business: Briefcase,
  'One Page': FileCode,
  More: ChevronDown,
};

const UPLOAD_FORMAT_TAGS = ['PSD', 'JPG', 'PNG', 'GIF', 'BMP', 'SVG', 'AVIF'];

export function WelcomeScreen({
  onCreateBlankCanvas,
  onOpenTemplate,
  onOpenFile,
  onOpenImage,
  onLoadFiles,
  isDragOver: externalDragOver = false,
}) {
  const [isNewProjectOpen, setIsNewProjectOpen] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [templatesModalMode, setTemplatesModalMode] = useState('templates');
  const { isPremium, isAdmin } = useAuth();
  const [selectedTemplateCat, setSelectedTemplateCat] = useState('All');
  const [publishedTemplates, setPublishedTemplates] = useState([]);
  const [deletedBuiltinIds, setDeletedBuiltinIds] = useState(() => new Set());

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      listPublishedTemplates(Boolean(isPremium || isAdmin)),
      listDeletedBuiltinTemplateIds(),
    ]).then(([pubRes, delRes]) => {
      if (!active) return;
      if (pubRes.status === 'fulfilled' && Array.isArray(pubRes.value)) {
        setPublishedTemplates(pubRes.value);
      }
      if (delRes.status === 'fulfilled' && delRes.value instanceof Set) {
        setDeletedBuiltinIds(delRes.value);
      }
    });
    return () => {
      active = false;
    };
  }, [isPremium, isAdmin]);

  const visibleBuiltinTemplates = mergeTemplatesCatalog(
    publishedTemplates,
    deletedBuiltinIds,
    EDITABLE_TEMPLATES
  );
  const [customPresetConfig, setCustomPresetConfig] = useState(null);
  const [localDragOver, setLocalDragOver] = useState(false);
  const [mobileNavTab, setMobileNavTab] = useState('templates');
  const [isMobileUploadPickerOpen, setIsMobileUploadPickerOpen] = useState(false);

  const fileInputRef = useRef(null);
  const templatesSectionRef = useRef(null);

  const scrollToTemplates = () => {
    setMobileNavTab('templates');
    templatesSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const triggerOpenFile = () => {
    if (onOpenFile) onOpenFile();
    else if (onOpenImage) onOpenImage();
    else if (fileInputRef.current) fileInputRef.current.click();
  };

  const handleDragOverArea = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!localDragOver) setLocalDragOver(true);
  };

  const handleDragLeaveArea = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setLocalDragOver(false);
  };

  const handleDropFiles = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setLocalDragOver(false);

    const files = extractFilesFromEvent(e);
    if (files && files.length > 0) {
      onLoadFiles?.(files);
    }
  };

  const handleFileInputChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      const files = Array.from(e.target.files);
      onLoadFiles?.(files);
      e.target.value = '';
    }
  };

  const handleCardKeyDown = (e, callback) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      callback();
    }
  };

  return (
    <div
      className={styles.welcomeScreenWrapper}
      data-testid="editor-welcome-screen"
      onDragOver={(e) => {
        if (isExternalFileDrag(e)) {
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = 'copy';
        }
      }}
      onDrop={(e) => {
        if (isExternalFileDrag(e)) {
          e.preventDefault();
          e.stopPropagation();
          setLocalDragOver(false);
          const files = extractFilesFromEvent(e);
          if (files && files.length > 0) {
            onLoadFiles?.(files);
          }
        }
      }}
    >
      <div className={styles.welcomeContent}>
        {/* MOBILE ONLY (< 768px): Prominent Side-by-Side Add New & Upload Image Actions */}
        <div className={styles.mobileHeroActions} data-testid="mobile-home-actions">
          <button
            type="button"
            className={styles.mobileAddNewBtn}
            onClick={() => {
              setMobileNavTab('add');
              setCustomPresetConfig(null);
              setIsNewProjectOpen(true);
            }}
            data-testid="mobile-home-add-new-btn"
          >
            <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
            <span>Add New</span>
          </button>

          <button
            type="button"
            className={styles.mobileTemplatesBtn}
            onClick={() => setIsMobileUploadPickerOpen(true)}
            data-testid="mobile-home-upload-btn"
          >
            <UploadCloud size={17} strokeWidth={2} aria-hidden="true" />
            <span>Upload Image</span>
          </button>
        </div>

        {/* TOP: Hero Section (Desktop & Tablet) */}
        <section className={styles.heroSection} aria-label="Photoshop Studio welcome">
          <div className={styles.heroTextCol}>
            <h1 className={styles.heroHeading}>
              Create, <span className={styles.heroGradientText}>Edit &amp; Design</span>
            </h1>
            <p className={styles.heroSubtitle}>
              A powerful online Photoshop-like editor for your images, graphics and creative designs.
            </p>

            <div className={styles.heroActionsRow} data-testid="welcome-action-cards">
              <button
                type="button"
                className={styles.primaryActionBtn}
                onClick={() => {
                  setCustomPresetConfig(null);
                  setIsNewProjectOpen(true);
                }}
                data-testid="welcome-card-new-project"
                id="start-blank-canvas-btn"
              >
                <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
                <span>New Project</span>
              </button>

              <button
                type="button"
                className={styles.secondaryActionBtn}
                onClick={triggerOpenFile}
                data-testid="welcome-card-open-file"
                id="start-open-file-btn"
              >
                <FolderOpen size={17} strokeWidth={2} aria-hidden="true" />
                <span>Open File</span>
              </button>
            </div>
          </div>

          <div className={styles.heroArtCol}>
            <img
              src={heroIllustration}
              alt="Photoshop Studio artwork with Ps emblem, brush, selection box, and layers"
              className={styles.heroIllustration}
            />
          </div>
        </section>

        {/* CENTER: Compact Horizontal Upload & Edit Bar (60-70px) */}
        <div
          role="button"
          tabIndex={0}
          className={`${styles.compactUploadBar} ${localDragOver || externalDragOver ? styles.mainUploadBoxActive : ''}`}
          onDragOver={handleDragOverArea}
          onDragLeave={handleDragLeaveArea}
          onDrop={handleDropFiles}
          onClick={triggerOpenFile}
          onKeyDown={(e) => handleCardKeyDown(e, triggerOpenFile)}
          data-testid="welcome-upload-dropzone"
          data-drag-drop-area="true"
          id="welcome-upload-dropzone"
          aria-label="Upload & Edit: Drag & drop your file here or click to browse"
        >
          <div className={styles.uploadBarLeft}>
            <div className={styles.uploadBarIconWrap}>
              <UploadCloud size={22} strokeWidth={2} className={styles.uploadCloudIcon} aria-hidden="true" />
            </div>
            <span className={styles.uploadBarLabel}>Upload &amp; Edit</span>
            <span className={styles.uploadBarDivider} aria-hidden="true" />
            <span className={styles.uploadBarPrompt}>
              Drag &amp; drop your file here or click to <span className={styles.browseLink}>browse</span>
            </span>
          </div>

          <div className={styles.uploadFormatTags} aria-hidden="true">
            {UPLOAD_FORMAT_TAGS.map((fmt) => (
              <span key={fmt} className={styles.uploadFormatTag}>
                {fmt}
              </span>
            ))}
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          className={styles.hiddenInput}
          accept=".psd,image/vnd.adobe.photoshop,image/png,image/jpeg,image/webp,image/gif,image/bmp,image/svg+xml,image/avif,image/x-icon,.jpg,.jpeg,.png,.webp,.gif,.bmp,.svg,.avif,.ico"
          multiple
          onChange={handleFileInputChange}
          data-testid="welcome-file-input"
        />

        {/* TEMPLATES: Start with an Editable Template */}
        <section
          ref={templatesSectionRef}
          className={styles.templatesSection}
          aria-label="Start with a Template"
          data-testid="welcome-templates-section"
        >
          <div className={styles.presetsHeaderRow}>
            <div className={styles.templatesTitleBlock}>
              <div className={styles.presetsTitleGroup}>
                <Layers size={15} className={styles.presetsHeaderIcon} aria-hidden="true" />
                <span className={styles.presetsSectionLabel}>
                  <span className={styles.desktopLabelOnly}>Start with a Template</span>
                  <span className={styles.mobileLabelOnly}>Templates</span>
                </span>
              </div>
              <p className={styles.templatesSubtext}>
                Choose from professional, fully editable templates. Customize text, images, colors and more.
              </p>
            </div>

            <button
              type="button"
              className={styles.seeAllTemplatesBtn}
              onClick={() => {
                setTemplatesModalMode('templates');
                setIsTemplatesOpen(true);
              }}
              data-testid="see-all-templates-btn"
            >
              <LayoutGrid size={14} aria-hidden="true" />
              <span className={styles.desktopLabelOnly}>See All Templates</span>
              <span className={styles.mobileLabelOnly}>View All</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>

          <div className={styles.templateCatsRow} role="tablist" aria-label="Template Categories">
            {TEMPLATE_CATEGORIES.map((cat) => {
              const CatIcon = CATEGORY_ICONS[cat] || LayoutGrid;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={selectedTemplateCat === cat}
                  className={`${styles.templateCatPill} ${selectedTemplateCat === cat ? styles.templateCatPillActive : ''}`}
                  onClick={() => setSelectedTemplateCat(cat)}
                  data-testid={`welcome-tpl-cat-${cat.toLowerCase().replace(/\s+/g, '-')}`}
                >
                  <CatIcon size={13} aria-hidden="true" />
                  <span>{cat}</span>
                </button>
              );
            })}
          </div>

          <div className={styles.templateCardsGrid} data-testid="welcome-templates-grid">
            {(selectedTemplateCat === 'All'
              ? visibleBuiltinTemplates
              : visibleBuiltinTemplates.filter((t) => t.category === selectedTemplateCat)
            ).map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                className={styles.templatePreviewCard}
                onClick={() =>
                  onOpenTemplate?.(
                    tpl.source === 'firestore' ? JSON.parse(JSON.stringify(tpl)) : tpl
                  )
                }
                data-testid={`welcome-template-card-${tpl.id}`}
                title={`${tpl.name} (${tpl.width}×${tpl.height} • ${tpl.layers.length + 1} editable layers)`}
              >
                <div className={styles.templateThumbWrap} style={getTemplateThumbBackgroundStyle(tpl)}>
                  {tpl.source === 'firestore' && tpl.thumbnailUrl ? (
                    <img
                      src={tpl.thumbnailUrl}
                      alt={tpl.name}
                      loading="lazy"
                      className={styles.templateThumbSvg}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  ) : (
                    <TemplatePreviewThumb template={tpl} className={styles.templateThumbSvg} />
                  )}
                  {tpl.isPremium && (
                    <span
                      className={styles.premiumCrownBadge}
                      title="Premium Template (Free during launch)"
                      data-testid={`template-premium-badge-${tpl.id}`}
                    >
                      <Crown size={11} strokeWidth={2.2} aria-hidden="true" />
                    </span>
                  )}
                </div>
                <div className={styles.templateCardMeta}>
                  <span className={styles.templateCardTitle}>{tpl.name}</span>
                  <span className={styles.templateCardSub}>
                    {tpl.width} × {tpl.height} px · {tpl.category}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Mobile Fixed Bottom Navigation (< 768px): Templates | Add New */}
      <nav
        className={styles.mobileBottomNav}
        aria-label="Mobile Homepage Navigation"
        data-testid="mobile-home-bottom-nav"
      >
        <button
          type="button"
          className={`${styles.mobileBottomNavItem} ${mobileNavTab === 'templates' ? styles.mobileBottomNavItemActive : ''}`}
          onClick={scrollToTemplates}
          data-testid="mobile-home-nav-templates"
        >
          <LayoutGrid size={20} />
          <span>Templates</span>
        </button>
        <button
          type="button"
          className={`${styles.mobileBottomNavItem} ${isNewProjectOpen || mobileNavTab === 'add' ? styles.mobileBottomNavItemActive : ''}`}
          onClick={() => {
            setMobileNavTab('add');
            setCustomPresetConfig(null);
            setIsNewProjectOpen(true);
          }}
          data-testid="mobile-home-nav-add-new"
        >
          <Plus size={20} />
          <span>Add New</span>
        </button>
      </nav>

      {/* Mobile Native Image Picker Sheet (Gallery + Camera) */}
      <MobileImagePickerSheet
        isOpen={isMobileUploadPickerOpen}
        title="Upload Image"
        accept=".psd,image/vnd.adobe.photoshop,image/png,image/jpeg,image/webp,image/gif,image/bmp,image/svg+xml,image/avif,image/x-icon,.jpg,.jpeg,.png,.webp,.gif,.bmp,.svg,.avif,.ico"
        multiple
        onClose={() => setIsMobileUploadPickerOpen(false)}
        onPickFiles={(files) => {
          onLoadFiles?.(files);
        }}
      />

      {/* Existing New Project Dialog */}
      <NewProjectModal
        isOpen={isNewProjectOpen}
        initialPreset={customPresetConfig}
        onClose={() => {
          setIsNewProjectOpen(false);
          setCustomPresetConfig(null);
        }}
        onCreate={(config) => {
          onCreateBlankCanvas(config);
          setIsNewProjectOpen(false);
          setCustomPresetConfig(null);
        }}
      />

      {/* Existing All Canvas Sizes / Templates Dialog */}
      <TemplatesModal
        isOpen={isTemplatesOpen}
        initialMode={templatesModalMode}
        onClose={() => setIsTemplatesOpen(false)}
        onOpenEditableTemplate={(tpl) => {
          onOpenTemplate?.(tpl);
          setIsTemplatesOpen(false);
        }}
        onSelectTemplate={(config) => {
          onCreateBlankCanvas(config);
          setIsTemplatesOpen(false);
        }}
      />
    </div>
  );
}

export default WelcomeScreen;

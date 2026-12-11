import { useState, useRef, useEffect, useMemo } from 'react';
import {
  LayoutGrid,
  Search,
  Camera,
  Video,
  Share2,
  Printer,
  Monitor,
  Smartphone,
  FileImage,
  Sparkles,
  Crown,
} from 'lucide-react';
import { modalStyles, ModalHeader, ModalFooter, useModalBehavior } from '../ModalSystem';
import { TemplatePreviewThumb, getTemplateThumbBackgroundStyle } from './TemplatePreviewThumb';
import { EDITABLE_TEMPLATES, TEMPLATE_CATEGORIES } from '../../utils/editableTemplates';
import { useAuth } from '@/auth/AuthContext';
import {
  listDeletedBuiltinTemplateIds,
  listPublishedTemplates,
  mergeTemplatesCatalog,
} from '@/services/dashboardService';
import styles from './TemplatesModal.module.css';

const TEMPLATES = [
  { id: 'ig-post', name: 'Instagram Post', category: 'Social Media', w: 1080, h: 1080, dpi: 72, aspect: '1:1', desc: 'Square social media post', icon: Camera, color: '#e1306c' },
  { id: 'ig-story', name: 'Instagram Story', category: 'Social Media', w: 1080, h: 1920, dpi: 72, aspect: '9:16', desc: 'Full screen vertical story / Reels', icon: Smartphone, color: '#c084fc' },
  { id: 'yt-thumb', name: 'YouTube Thumbnail', category: 'Social Media', w: 1280, h: 720, dpi: 72, aspect: '16:9', desc: 'HD video thumbnail cover', icon: Video, color: '#ef4444' },
  { id: 'fb-cover', name: 'Facebook Cover', category: 'Social Media', w: 1640, h: 664, dpi: 72, aspect: '2.5:1', desc: 'Facebook page cover header', icon: Share2, color: '#3b82f6' },
  { id: 'x-header', name: 'X / LinkedIn Banner', category: 'Social Media', w: 1500, h: 500, dpi: 72, aspect: '3:1', desc: 'Wide social profile banner', icon: Share2, color: '#38bdf8' },
  { id: 'fhd-1080', name: 'Full HD Canvas', category: 'Web', w: 1920, h: 1080, dpi: 72, aspect: '16:9', desc: 'Standard widescreen presentation', icon: Monitor, color: '#10b981' },
  { id: 'web-hero', name: 'Website Hero', category: 'Web', w: 1440, h: 900, dpi: 72, aspect: '16:10', desc: 'Desktop landing hero viewport', icon: Monitor, color: '#06b6d4' },
  { id: 'og-meta', name: 'Open Graph Card', category: 'Web', w: 1200, h: 630, dpi: 72, aspect: '1.9:1', desc: 'Social link preview graphic', icon: FileImage, color: '#8b5cf6' },
  { id: 'a4-print', name: 'A4 Print Document', category: 'Print', w: 2480, h: 3508, dpi: 300, aspect: '1:1.41', desc: 'Standard A4 print @ 300 DPI', icon: Printer, color: '#f59e0b' },
  { id: 'us-letter', name: 'US Letter Print', category: 'Print', w: 2550, h: 3300, dpi: 300, aspect: '8.5×11"', desc: 'Letter flyer @ 300 DPI', icon: Printer, color: '#f97316' },
  { id: 'photo-4x6', name: 'Photo Print 6×4', category: 'Photo', w: 1800, h: 1200, dpi: 300, aspect: '3:2', desc: 'Classic DSLR photo frame', icon: FileImage, color: '#ec4899' },
  { id: 'portrait-4x5', name: 'Portrait 4:5', category: 'Photo', w: 1080, h: 1350, dpi: 72, aspect: '4:5', desc: 'Tall feed & editorial portrait', icon: Sparkles, color: '#a855f7' },
];

const CATEGORIES = ['All', 'Social Media', 'Web', 'Print', 'Photo'];

export function TemplatesModal({
  isOpen,
  initialMode = 'templates',
  onClose,
  onSelectTemplate,
  onOpenEditableTemplate,
}) {
  const dialogRef = useRef(null);
  const [mode, setMode] = useState(initialMode);
  const { isPremium, isAdmin } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [publishedTemplates, setPublishedTemplates] = useState([]);
  const [deletedBuiltinIds, setDeletedBuiltinIds] = useState(() => new Set());

  useEffect(() => {
    if (!isOpen || mode !== 'templates') return undefined;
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
  }, [isOpen, mode, isPremium, isAdmin]);

  const activeEditableTemplates = useMemo(
    () => mergeTemplatesCatalog(publishedTemplates, deletedBuiltinIds, EDITABLE_TEMPLATES),
    [publishedTemplates, deletedBuiltinIds]
  );

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setSelectedCategory('All');
      setSearchQuery('');
    }
  }, [isOpen, initialMode]);

  useModalBehavior({
    isOpen,
    dialogRef,
    trapFocus: true,
    preventEscapeClose: true,
  });

  const extraSubCategories = useMemo(
    () => ['Business Card', 'Invitation', 'Certificate', 'YouTube Thumbnail', 'Restaurant Menu', 'Advertisement', 'Event Graphics'],
    []
  );

  const filteredSizes = useMemo(() => {
    if (selectedCategory === 'All') return TEMPLATES;
    return TEMPLATES.filter((t) => t.category === selectedCategory);
  }, [selectedCategory]);

  const filteredEditableTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeEditableTemplates.filter((t) => {
      const catMatch =
        selectedCategory === 'All' ||
        t.category === selectedCategory ||
        t.subCategory === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        (t.subCategory && t.subCategory.toLowerCase().includes(q)) ||
        (t.description && t.description.toLowerCase().includes(q))
      );
    });
  }, [activeEditableTemplates, selectedCategory, searchQuery]);

  if (!isOpen) return null;

  const isTemplateMode = mode === 'templates';

  const handleChoose = (tpl) => {
    onSelectTemplate?.({
      name: tpl.name,
      width: tpl.w,
      height: tpl.h,
      dpi: tpl.dpi || 72,
      unit: 'px',
      bgColor: '#FFFFFF',
      isTransparent: false,
    });
  };

  return (
    <div
      className={modalStyles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="templates-modal-title"
      data-testid="templates-modal"
    >
      <div
        ref={dialogRef}
        className={`${modalStyles.modalCard} ${styles.templatesCard}`}
        onClick={(e) => e.stopPropagation()}
      >
        <ModalHeader
          icon={LayoutGrid}
          title={isTemplateMode ? 'Editable Design Templates' : 'All Canvas Sizes & Presets'}
          subtitle={
            isTemplateMode
              ? 'Multi-layer Photoshop Studio templates — every text, shape & image remains editable'
              : 'Select a dimension preset to open a new canvas immediately'
          }
          titleId="templates-modal-title"
          onClose={onClose}
          closeTestId="templates-close-btn"
        />

        <div className={styles.modalSplitBody}>
          {/* Left Sidebar: Categories */}
          <aside className={styles.leftCategorySidebar} aria-label="Template Categories">
            <div className={styles.sidebarSectionLabel}>Categories</div>
            {(isTemplateMode ? TEMPLATE_CATEGORIES : CATEGORIES).map((cat) => {
              const label = cat === 'All' && isTemplateMode ? 'All Templates' : cat;
              const count = isTemplateMode
                ? cat === 'All'
                  ? activeEditableTemplates.length
                  : activeEditableTemplates.filter((t) => t.category === cat).length
                : cat === 'All'
                  ? TEMPLATES.length
                  : TEMPLATES.filter((t) => t.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  className={`${styles.sidebarCatBtn} ${selectedCategory === cat ? styles.sidebarCatBtnActive : ''}`}
                  onClick={() => setSelectedCategory(cat)}
                  data-testid={`templates-cat-${cat.toLowerCase().replace(/\s+/g, '-')}`}
                >
                  <span>{label}</span>
                  <span className={styles.sidebarCatCount}>{count}</span>
                </button>
              );
            })}

            {isTemplateMode && (
              <>
                <div className={styles.sidebarSectionLabel} style={{ marginTop: 10 }}>Specialty</div>
                {extraSubCategories.map((sub) => {
                  const count = activeEditableTemplates.filter((t) => t.subCategory === sub).length;
                  return (
                    <button
                      key={sub}
                      type="button"
                      className={`${styles.sidebarCatBtn} ${selectedCategory === sub ? styles.sidebarCatBtnActive : ''}`}
                      onClick={() => setSelectedCategory(sub)}
                      data-testid={`templates-cat-${sub.toLowerCase().replace(/\s+/g, '-')}`}
                    >
                      <span>{sub}</span>
                      <span className={styles.sidebarCatCount}>{count}</span>
                    </button>
                  );
                })}
              </>
            )}

            <div className={styles.sidebarModeSwitch}>
              <button
                type="button"
                className={`${styles.sidebarCatBtn} ${!isTemplateMode ? styles.sidebarCatBtnActive : ''}`}
                onClick={() => {
                  setMode(isTemplateMode ? 'sizes' : 'templates');
                  setSelectedCategory('All');
                }}
                data-testid={isTemplateMode ? 'templates-mode-sizes' : 'templates-mode-editable'}
              >
                <span>{isTemplateMode ? 'Blank Canvas Sizes' : 'Editable Templates'}</span>
              </button>
            </div>
          </aside>

          {/* Right Pane: Search + Scrollable Grid */}
          <div className={styles.rightGalleryPane}>
            {isTemplateMode && (
              <div className={styles.searchBarRow}>
                <Search size={15} className={styles.searchIcon} aria-hidden="true" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search templates by name, category or keyword..."
                  className={styles.searchInput}
                  data-testid="templates-search-input"
                />
              </div>
            )}

            <div className={styles.templatesGridWrap}>
              {isTemplateMode ? (
                filteredEditableTemplates.length === 0 ? (
                  <div className={styles.emptySearchState}>
                    No templates matched “{searchQuery}”. Try clearing your search or choosing All Templates.
                  </div>
                ) : (
                  <div className={styles.templatesGrid}>
                    {filteredEditableTemplates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        className={styles.templateCard}
                        onClick={() =>
                          onOpenEditableTemplate?.(
                            tpl.source === 'firestore' ? JSON.parse(JSON.stringify(tpl)) : tpl
                          )
                        }
                        data-testid={`editable-template-item-${tpl.id}`}
                      >
                        <div className={styles.tplThumbPreview} style={getTemplateThumbBackgroundStyle(tpl)}>
                          {tpl.source === 'firestore' && tpl.thumbnailUrl ? (
                            <img
                              src={tpl.thumbnailUrl}
                              alt={tpl.name}
                              className={styles.tplThumbSvg}
                              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                            />
                          ) : (
                            <TemplatePreviewThumb template={tpl} className={styles.tplThumbSvg} />
                          )}
                          {tpl.isPremium && (
                            <span
                              className={styles.tplPremiumCrown}
                              title="Premium Template (Free during launch)"
                              data-testid={`modal-template-premium-badge-${tpl.id}`}
                            >
                              <Crown size={11} strokeWidth={2.2} aria-hidden="true" />
                            </span>
                          )}
                          <span className={styles.tplAspectBadge}>{tpl.layers.length + 1} layers</span>
                        </div>
                        <div className={styles.tplName}>{tpl.name}</div>
                        <div className={styles.tplDims}>
                          {tpl.subCategory || tpl.category} • {tpl.width} × {tpl.height} px
                        </div>
                        <div className={styles.tplDesc}>{tpl.description}</div>
                      </button>
                    ))}
                  </div>
                )
              ) : (
                <div className={styles.templatesGrid}>
                  {filteredSizes.map((tpl) => {
                    const Icon = tpl.icon;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        className={styles.templateCard}
                        onClick={() => handleChoose(tpl)}
                        data-testid={`template-item-${tpl.id}`}
                      >
                        <div className={styles.tplCardTop}>
                          <div
                            className={styles.tplIconCircle}
                            style={{ color: tpl.color, borderColor: `${tpl.color}33`, background: `${tpl.color}18` }}
                          >
                            <Icon size={17} />
                          </div>
                          <span className={styles.tplAspect}>{tpl.aspect}</span>
                        </div>
                        <div className={styles.tplName}>{tpl.name}</div>
                        <div className={styles.tplDims}>
                          {tpl.w} × {tpl.h} px • {tpl.dpi} DPI
                        </div>
                        <div className={styles.tplDesc}>{tpl.desc}</div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        <ModalFooter
          leftContent={
            <span>
              {isTemplateMode
                ? `${filteredEditableTemplates.length} editable templates available`
                : `${filteredSizes.length} presets available`}
            </span>
          }
        >
          <button
            type="button"
            className={modalStyles.btnSecondary}
            onClick={onClose}
            data-testid="templates-cancel-btn"
          >
            Cancel
          </button>
        </ModalFooter>
      </div>
    </div>
  );
}

export default TemplatesModal;

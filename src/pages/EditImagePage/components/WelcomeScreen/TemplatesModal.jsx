import { useState, useRef } from 'react';
import {
  LayoutGrid,
  Camera,
  Video,
  Share2,
  Printer,
  Monitor,
  Smartphone,
  FileImage,
  Sparkles,
} from 'lucide-react';
import { modalStyles, ModalHeader, ModalFooter, useModalBehavior } from '../ModalSystem';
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

export function TemplatesModal({ isOpen, onClose, onSelectTemplate }) {
  const dialogRef = useRef(null);
  const [selectedCategory, setSelectedCategory] = useState('All');

  useModalBehavior({
    isOpen,
    dialogRef,
    trapFocus: true,
    preventEscapeClose: true,
  });

  if (!isOpen) return null;

  const filtered =
    selectedCategory === 'All'
      ? TEMPLATES
      : TEMPLATES.filter((t) => t.category === selectedCategory);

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
          title="All Canvas Sizes & Templates"
          subtitle="Select a dimension preset to open a new canvas immediately"
          titleId="templates-modal-title"
          onClose={onClose}
          closeTestId="templates-close-btn"
        />

        <div className={styles.categoryTabs} role="tablist" aria-label="Template Categories">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat}
              className={`${styles.catTabBtn} ${selectedCategory === cat ? styles.catTabBtnActive : ''}`}
              onClick={() => setSelectedCategory(cat)}
              data-testid={`templates-cat-${cat.toLowerCase().replace(/\s+/g, '-')}`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className={styles.templatesGridWrap}>
          <div className={styles.templatesGrid}>
            {filtered.map((tpl) => {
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
        </div>

        <ModalFooter leftContent={<span>{filtered.length} presets available</span>}>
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

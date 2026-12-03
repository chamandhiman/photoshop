import { useState, useRef } from 'react';
import {
  Plus,
  FolderOpen,
  Image as ImageIcon,
  UploadCloud,
  Smartphone,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { isExternalFileDrag, extractFilesFromEvent } from '@/utils/dragDropHelpers';
import heroIllustration from '@/assets/images/photoshop-hero-illustration.png';
import dropzoneWave from '@/assets/decorations/dropzone-wave.svg';
import { NewProjectModal } from './NewProjectModal';
import { TemplatesModal } from './TemplatesModal';
import styles from './WelcomeScreen.module.css';

function InstagramIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="ps-ig-grad" x1="2" y1="22" x2="22" y2="2" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffda77" />
          <stop offset="30%" stopColor="#f88344" />
          <stop offset="65%" stopColor="#e1306c" />
          <stop offset="100%" stopColor="#833ab4" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="url(#ps-ig-grad)" />
      <rect x="5.5" y="5.5" width="13" height="13" rx="3.8" stroke="#FFFFFF" strokeWidth="1.7" />
      <circle cx="12" cy="12" r="3.1" stroke="#FFFFFF" strokeWidth="1.7" />
      <circle cx="16.1" cy="7.9" r="0.95" fill="#FFFFFF" />
    </svg>
  );
}

function YouTubeIcon({ size = 21 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="1.5" y="4.5" width="21" height="15" rx="4.2" fill="#EF4444" />
      <polygon points="10,8.7 16,12 10,15.3" fill="#FFFFFF" />
    </svg>
  );
}

function FacebookIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#2563EB" />
      <path
        d="M13.5 8H15V5.5H13C10.8 5.5 10 6.8 10 9V11H8V13.5H10V19H13V13.5H15.2L15.6 11H13V9.2C13.01 8.5 13.2 8 13.5 8Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

function CustomSizeIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect
        x="3.5"
        y="3.5"
        width="17"
        height="17"
        rx="3"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeDasharray="3.2 2.6"
      />
    </svg>
  );
}

const POPULAR_PRESETS = [
  {
    id: 'ig-post',
    name: 'Instagram Post',
    dims: '1080 × 1080',
    width: 1080,
    height: 1080,
    featured: true,
    icon: <InstagramIcon size={20} />,
  },
  {
    id: 'ig-story',
    name: 'Instagram Story',
    dims: '1080 × 1920',
    width: 1080,
    height: 1920,
    icon: <Smartphone size={19} color="#c084fc" />,
  },
  {
    id: 'yt-thumb',
    name: 'YouTube Thumbnail',
    dims: '1280 × 720',
    width: 1280,
    height: 720,
    icon: <YouTubeIcon size={21} />,
  },
  {
    id: 'fb-cover',
    name: 'Facebook Cover',
    dims: '1640 × 664',
    width: 1640,
    height: 664,
    icon: <FacebookIcon size={20} />,
  },
  {
    id: 'custom',
    name: 'Custom Size',
    dims: 'Width × Height',
    width: null,
    height: null,
    icon: <CustomSizeIcon size={19} />,
  },
];

export function WelcomeScreen({
  onCreateBlankCanvas,
  onOpenFile,
  onOpenImage,
  onLoadFiles,
  isDragOver: externalDragOver = false,
}) {
  const [isNewProjectOpen, setIsNewProjectOpen] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [customPresetConfig, setCustomPresetConfig] = useState(null);
  const [localDragOver, setLocalDragOver] = useState(false);

  const fileInputRef = useRef(null);

  const triggerOpenFile = () => {
    if (onOpenFile) onOpenFile();
    else if (onOpenImage) onOpenImage();
    else if (fileInputRef.current) fileInputRef.current.click();
  };

  const handlePresetClick = (preset) => {
    if (preset.width && preset.height) {
      onCreateBlankCanvas({
        name: `${preset.name.replace(/\s+/g, '-')}.png`,
        width: preset.width,
        height: preset.height,
        bgColor: '#FFFFFF',
        isTransparent: false,
      });
    } else {
      setCustomPresetConfig({ label: 'Custom Canvas' });
      setIsNewProjectOpen(true);
    }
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
        {/* TOP: Hero Section */}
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

        {/* CENTER: Wide Drag & Drop Upload Area */}
        <div
          role="button"
          tabIndex={0}
          className={`${styles.mainUploadBox} ${localDragOver || externalDragOver ? styles.mainUploadBoxActive : ''}`}
          onDragOver={handleDragOverArea}
          onDragLeave={handleDragLeaveArea}
          onDrop={handleDropFiles}
          onClick={triggerOpenFile}
          onKeyDown={(e) => handleCardKeyDown(e, triggerOpenFile)}
          data-testid="welcome-upload-dropzone"
          data-drag-drop-area="true"
          id="welcome-upload-dropzone"
          aria-label="Drop your files here or browse files from your computer"
        >
          <img
            src={dropzoneWave}
            alt=""
            aria-hidden="true"
            className={styles.dropzoneWaveBg}
          />

          <div className={styles.uploadForeground}>
            <UploadCloud size={40} strokeWidth={1.85} className={styles.uploadCloudIcon} aria-hidden="true" />
            <h2 className={styles.uploadHeading}>Drop your files here</h2>
            <p className={styles.uploadSubtext}>
              or <span className={styles.browseLink}>browse files</span> from your computer
            </p>
            <div className={styles.formatsBadge}>
              <ImageIcon size={13} className={styles.formatsIcon} aria-hidden="true" />
              <span>Supports PSD, JPG, PNG, WEBP, GIF, BMP, SVG and AVIF</span>
            </div>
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

        {/* BOTTOM: Popular Canvas Sizes */}
        <section className={styles.presetsSection} aria-label="Popular Canvas Sizes">
          <div className={styles.presetsHeaderRow}>
            <div className={styles.presetsTitleGroup}>
              <Layers size={15} className={styles.presetsHeaderIcon} aria-hidden="true" />
              <span className={styles.presetsSectionLabel}>Popular Canvas Sizes</span>
            </div>

            <button
              type="button"
              className={styles.viewAllSizesBtn}
              onClick={() => setIsTemplatesOpen(true)}
              data-testid="view-all-sizes-btn"
            >
              <span>View All Sizes</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          </div>

          <div className={styles.presetMiniCardsRow} data-testid="popular-presets-row">
            {POPULAR_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`${styles.presetMiniCard} ${p.featured ? styles.presetMiniCardFeatured : ''}`}
                onClick={() => handlePresetClick(p)}
                data-testid={`preset-card-${p.id}`}
                title={`${p.name} (${p.dims})`}
              >
                <div className={styles.presetMiniIcon}>{p.icon}</div>
                <div className={styles.presetMiniText}>
                  <span className={styles.presetMiniName}>{p.name}</span>
                  <span className={styles.presetMiniDims}>{p.dims}</span>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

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
        onClose={() => setIsTemplatesOpen(false)}
        onSelectTemplate={(config) => {
          onCreateBlankCanvas(config);
          setIsTemplatesOpen(false);
        }}
      />
    </div>
  );
}

export default WelcomeScreen;

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  X,
  Search,
  Image as ImageIcon,
  Shapes,
  Sparkles,
  Plug,
  Clock,
  Heart,
  Layers,
  AlertCircle,
  Loader2,
  Plus,
  ExternalLink,
  Check,
  RotateCcw,
} from 'lucide-react';
import {
  PHOTO_CATEGORIES,
  ICONIFY_COLLECTIONS,
  ICON_CATEGORIES,
  SHAPE_ASSETS,
  ILLUSTRATION_CATEGORIES,
  ILLUSTRATION_ASSETS,
  PLUGIN_INTEGRATIONS,
  getActivePhotoProvider,
  fetchPhotos,
  searchIconifyIcons,
  fetchIconifySvgAsset,
  getLastAssetsCategory,
  setLastAssetsCategory,
  getFavoriteAssets,
  toggleFavoriteAsset,
  getRecentAssets,
  recordRecentAsset,
} from '../utils/assetsService';
import styles from './AssetsOverlay.module.css';

const PHOTOS_PER_PAGE = 6;

function buildPaginationItems(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = [1];
  const left = Math.max(2, currentPage - 1);
  const right = Math.min(totalPages - 1, currentPage + 1);
  if (left > 2) pages.push('ellipsis-left');
  for (let p = left; p <= right; p += 1) {
    pages.push(p);
  }
  if (right < totalPages - 1) pages.push('ellipsis-right');
  pages.push(totalPages);
  return pages;
}

const TOP_TABS = [
  { id: 'all', label: 'All', icon: Layers },
  { id: 'photos', label: 'Photos', icon: ImageIcon },
  { id: 'icons', label: 'Icons', icon: Sparkles },
  { id: 'shapes', label: 'Shapes', icon: Shapes },
  { id: 'illustrations', label: 'Illustrations', icon: Sparkles },
  { id: 'plugins', label: 'Plugins', icon: Plug },
];

const ORIENTATIONS = [
  { id: '', label: 'All Orientations' },
  { id: 'landscape', label: 'Landscape' },
  { id: 'portrait', label: 'Portrait' },
  { id: 'squarish', label: 'Square' },
];

function renderShapePreviewSvg(shapeType) {
  switch (shapeType) {
    case 'rect':
      return <rect x="10" y="14" width="44" height="36" fill="currentColor" rx="2" />;
    case 'rounded-rect':
      return <rect x="10" y="14" width="44" height="36" fill="currentColor" rx="10" />;
    case 'circle':
      return <circle cx="32" cy="32" r="20" fill="currentColor" />;
    case 'ellipse':
      return <ellipse cx="32" cy="32" rx="24" ry="15" fill="currentColor" />;
    case 'triangle':
      return <polygon points="32,10 54,52 10,52" fill="currentColor" />;
    case 'star':
      return (
        <polygon
          points="32,8 39,23 55,25 43,36 46,52 32,44 18,52 21,36 9,25 25,23"
          fill="currentColor"
        />
      );
    case 'polygon':
      return <polygon points="32,9 52,20 52,44 32,55 12,44 12,20" fill="currentColor" />;
    case 'arrow':
      return (
        <path
          d="M10 32 H48 M36 20 L50 32 L36 44"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      );
    case 'line':
      return <line x1="8" y1="32" x2="56" y2="32" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />;
    case 'speech-bubble':
      return (
        <path
          d="M12 14 H52 A6 6 0 0 1 58 20 V40 A6 6 0 0 1 52 46 H28 L16 56 V46 H12 A6 6 0 0 1 6 40 V20 A6 6 0 0 1 12 14 Z"
          fill="currentColor"
        />
      );
    case 'custom-shape':
      return (
        <path
          d="M32 52 C14 40 8 28 14 18 C20 10 29 14 32 20 C35 14 44 10 50 18 C56 28 50 40 32 52 Z"
          fill="currentColor"
        />
      );
    case 'diamond':
      return <polygon points="32,8 56,32 32,56 8,32" fill="currentColor" />;
    default:
      return <rect x="10" y="14" width="44" height="36" fill="currentColor" />;
  }
}

function renderIllustrationPreviewSvg(illus) {
  return (
    <svg viewBox={illus.viewBox} className={styles.vectorThumbSvg}>
      {illus.elements.map((el, idx) => {
        const Tag = el.tag;
        const attrs = { ...el.attrs };
        if (!illus.isMultiColor && !attrs.fill && attrs.fill !== 'none') {
          attrs.fill = illus.defaultFill || '#ffffff';
        }
        return <Tag key={idx} {...attrs} />;
      })}
    </svg>
  );
}

function renderIconPreviewSvg(icon) {
  if (!icon || !Array.isArray(icon.elements) || icon.elements.length === 0) {
    return null;
  }
  return (
    <svg viewBox={icon.viewBox || '0 0 24 24'} className={styles.iconThumb} aria-hidden="true">
      {icon.elements.map((el, idx) => {
        const Tag = el.tag;
        const attrs = { ...el.attrs };
        if (!icon.isMultiColor && !attrs.fill && !attrs.stroke) {
          attrs.fill = 'currentColor';
        }
        return <Tag key={idx} {...attrs} />;
      })}
    </svg>
  );
}

let lastAssetsModalPos = null;

export function AssetsOverlay({
  isOpen,
  onClose,
  onInsertAsset,
  selectedShapeCount = 0,
  defaultTab = 'photos',
  embedded = false,
}) {
  const activePhotoProvider = useMemo(() => getActivePhotoProvider(), []);
  const [activeTab, setActiveTab] = useState(() => {
    if (defaultTab && defaultTab !== 'fonts') return defaultTab;
    const last = getLastAssetsCategory();
    return last && last !== 'fonts' ? last : 'photos';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [sidebarMode, setSidebarMode] = useState('browse'); // 'browse' | 'recent' | 'favorites'
  const [selectedItem, setSelectedItem] = useState(null);
  const [isDraggingAsset, setIsDraggingAsset] = useState(false);
  const [insertingKey, setInsertingKey] = useState(null);

  // Photos state (powered by active PhotoProvider: DemoPhotoProvider offline / UnsplashPhotoProvider ready)
  const [photoCat, setPhotoCat] = useState('all');
  const [photoOrientation, setPhotoOrientation] = useState('');
  const [photos, setPhotos] = useState([]);
  const [photoPage, setPhotoPage] = useState(1);
  const [photoTotalPages, setPhotoTotalPages] = useState(1);
  const [photoTotalCount, setPhotoTotalCount] = useState(0);
  const [photosLoading, setPhotosLoading] = useState(false);
  const [photosError, setPhotosError] = useState(null);
  const [photosRetryNonce, setPhotosRetryNonce] = useState(0);

  // Movable modal position (persisted for the editor session)
  const [modalPos, setModalPos] = useState(() => lastAssetsModalPos);
  const modalRef = useRef(null);
  const modalDragRef = useRef(null);

  // Icons state
  const [iconCollection, setIconCollection] = useState('all');
  const [iconStyle, setIconStyle] = useState('all'); // 'all' | 'outline' | 'solid'
  const [iconCatQuery, setIconCatQuery] = useState('');
  const [icons, setIcons] = useState([]);
  const [iconsLoading, setIconsLoading] = useState(false);
  const [iconsError, setIconsError] = useState(null);
  const [iconsRetryNonce, setIconsRetryNonce] = useState(0);

  // Illustrations state
  const [illusCategory, setIllusCategory] = useState('all');

  // Persisted lists
  const [favorites, setFavorites] = useState(() => getFavoriteAssets());
  const [recentAssets, setRecentAssets] = useState(() => getRecentAssets());

  const searchInputRef = useRef(null);
  const photoAbortRef = useRef(null);
  const iconAbortRef = useRef(null);
  const insertLockRef = useRef(false);

  // Persist tab choice
  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setSidebarMode('browse');
    setSelectedItem(null);
    setLastAssetsCategory(tabId);
  };

  // Sync default tab & refresh persisted lists when opening; listen for canvas drop updates
  useEffect(() => {
    if (!isOpen) return;
    if (defaultTab && defaultTab !== 'fonts') {
      setActiveTab(defaultTab);
      setSidebarMode('browse');
      setSelectedItem(null);
      setLastAssetsCategory(defaultTab);
    }
    setFavorites(getFavoriteAssets());
    setRecentAssets(getRecentAssets());
    setIsDraggingAsset(false);
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 30);
  }, [isOpen, defaultTab]);

  useEffect(() => {
    const syncRecent = () => setRecentAssets(getRecentAssets());
    window.addEventListener('assets-recent-updated', syncRecent);
    return () => window.removeEventListener('assets-recent-updated', syncRecent);
  }, []);

  // Escape key closes overlay
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  // Debounce search query (250ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch photos from active PhotoProvider when filters or page change
  useEffect(() => {
    if (!isOpen) return;
    if (activeTab !== 'photos' && activeTab !== 'all') return;
    if (sidebarMode !== 'browse') return;

    if (photoAbortRef.current) {
      photoAbortRef.current.abort();
    }
    const controller = new AbortController();
    photoAbortRef.current = controller;

    const catObj = PHOTO_CATEGORIES.find((c) => c.id === photoCat);
    const catQuery = activeTab === 'photos' && catObj ? catObj.query : '';

    setPhotosLoading(true);
    setPhotosError(null);

    fetchPhotos({
      query: debouncedQuery,
      category: activeTab === 'photos' ? photoCat : 'all',
      categoryQuery: catQuery,
      orientation: activeTab === 'photos' ? photoOrientation : '',
      page: activeTab === 'photos' ? photoPage : 1,
      perPage: activeTab === 'all' ? 6 : PHOTOS_PER_PAGE,
      signal: controller.signal,
    })
      .then((res) => {
        setPhotos(res.results || []);
        setPhotoTotalPages(res.totalPages || 1);
        setPhotoTotalCount(typeof res.total === 'number' ? res.total : (res.results || []).length);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setPhotos([]);
        setPhotoTotalCount(0);
        setPhotoTotalPages(1);
        setPhotosError(err.message || 'Unable to load photos.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setPhotosLoading(false);
      });

    return () => controller.abort();
  }, [isOpen, activeTab, sidebarMode, debouncedQuery, photoCat, photoOrientation, photoPage, photosRetryNonce]);

  const handleRetryPhotos = useCallback(() => {
    setPhotosError(null);
    setPhotosRetryNonce((n) => n + 1);
  }, []);

  const clampModalPos = useCallback((x, y) => {
    const rect = modalRef.current?.getBoundingClientRect();
    const modalW = rect?.width || Math.min(880, window.innerWidth * 0.92);
    const modalH = rect?.height || Math.min(640, window.innerHeight * 0.84);
    const minX = 8;
    const minY = 8;
    const maxX = Math.max(minX, window.innerWidth - modalW - 8);
    const maxY = Math.max(minY, window.innerHeight - modalH - 8);
    return {
      x: Math.round(Math.max(minX, Math.min(maxX, x))),
      y: Math.round(Math.max(minY, Math.min(maxY, y))),
    };
  }, []);

  useEffect(() => {
    if (!isOpen || !lastAssetsModalPos) return;
    const clamped = clampModalPos(lastAssetsModalPos.x, lastAssetsModalPos.y);
    lastAssetsModalPos = clamped;
    setModalPos(clamped);
  }, [isOpen, clampModalPos]);

  const handleResetModalPos = useCallback(() => {
    lastAssetsModalPos = null;
    setModalPos(null);
  }, []);

  const handleHeaderPointerDown = useCallback((e) => {
    if (e.button !== 0) return;
    if (e.target.closest('button, input, select, a, [role="tab"]')) return;
    const rect = modalRef.current?.getBoundingClientRect();
    if (!rect) return;
    e.preventDefault();
    modalDragRef.current = {
      startClientX: e.clientX,
      startClientY: e.clientY,
      startLeft: rect.left,
      startTop: rect.top,
    };

    const handleMove = (moveEvt) => {
      if (!modalDragRef.current) return;
      const dx = moveEvt.clientX - modalDragRef.current.startClientX;
      const dy = moveEvt.clientY - modalDragRef.current.startClientY;
      const next = clampModalPos(
        modalDragRef.current.startLeft + dx,
        modalDragRef.current.startTop + dy
      );
      lastAssetsModalPos = next;
      setModalPos(next);
    };

    const handleUp = () => {
      modalDragRef.current = null;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  }, [clampModalPos]);

  const handlePhotoPageChange = useCallback(
    (nextPage) => {
      if (photosLoading || nextPage < 1 || nextPage > photoTotalPages || nextPage === photoPage) {
        return;
      }
      setPhotoPage(nextPage);
      setSelectedItem(null);
    },
    [photosLoading, photoPage, photoTotalPages]
  );

  const handleResetPhotoFilters = useCallback(() => {
    setSearchQuery('');
    setDebouncedQuery('');
    setPhotoCat('all');
    setPhotoOrientation('');
    setPhotoPage(1);
    setSidebarMode('browse');
    setSelectedItem(null);
  }, []);

  // Fetch Iconify icons when on Icons or All tab
  useEffect(() => {
    if (!isOpen) return;
    if (activeTab !== 'icons' && activeTab !== 'all') return;
    if (sidebarMode !== 'browse') return;

    if (iconAbortRef.current) {
      iconAbortRef.current.abort();
    }
    const controller = new AbortController();
    iconAbortRef.current = controller;

    const effectiveQuery = debouncedQuery || iconCatQuery || (activeTab === 'all' ? 'star' : '');

    setIconsLoading(true);
    setIconsError(null);

    searchIconifyIcons({
      query: effectiveQuery,
      collection: activeTab === 'icons' ? iconCollection : 'all',
      styleVariant: activeTab === 'icons' ? iconStyle : 'all',
      limit: activeTab === 'all' ? 16 : 72,
      signal: controller.signal,
    })
      .then((res) => {
        setIcons(res.results || []);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setIcons([]);
        setIconsError(err.message || 'Unable to load Iconify icons.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setIconsLoading(false);
      });

    return () => controller.abort();
  }, [isOpen, activeTab, sidebarMode, debouncedQuery, iconCollection, iconStyle, iconCatQuery, iconsRetryNonce]);

  const handleRetryIcons = useCallback(() => {
    setIconsRetryNonce((n) => n + 1);
  }, []);

  // Filtered Shapes
  const filteredShapes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SHAPE_ASSETS;
    return SHAPE_ASSETS.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.shapeType.toLowerCase().includes(q) ||
        s.keywords.some((k) => k.includes(q))
    );
  }, [searchQuery]);

  // Filtered Illustrations
  const filteredIllustrations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ILLUSTRATION_ASSETS.filter((ill) => {
      const catOk = illusCategory === 'all' || ill.category === illusCategory;
      const qOk =
        !q ||
        ill.name.toLowerCase().includes(q) ||
        ill.category.toLowerCase().includes(q) ||
        ill.keywords.some((k) => k.includes(q));
      return catOk && qOk;
    });
  }, [searchQuery, illusCategory]);

  const favoriteKeySet = useMemo(() => new Set(favorites.map((f) => f.key)), [favorites]);

  const handleToggleFav = (e, asset) => {
    e.stopPropagation();
    e.preventDefault();
    const next = toggleFavoriteAsset(asset);
    setFavorites(next);
  };

  // Resolve full asset payload (e.g. fetch Iconify SVG on demand) and insert into canvas
  const prepareAndInsertAsset = useCallback(
    async (asset, options = {}) => {
      if (!asset || insertLockRef.current) return;
      insertLockRef.current = true;
      setInsertingKey(asset.key || asset.name);

      try {
        let payload = asset;
        if (asset.assetType === 'icon' && !asset.elements) {
          const svgData = await fetchIconifySvgAsset(asset.prefix, asset.name);
          payload = {
            ...asset,
            viewBox: svgData.viewBox,
            vbWidth: svgData.vbWidth,
            vbHeight: svgData.vbHeight,
            elements: svgData.elements,
            isMultiColor: svgData.isMultiColor,
            singlePathData: svgData.singlePathData,
          };
        }

        setRecentAssets(recordRecentAsset(asset));
        await onInsertAsset?.(payload, options);
        onClose?.();
      } catch (err) {
        console.error('[AssetsOverlay] Failed to insert asset:', err);
      } finally {
        insertLockRef.current = false;
        setInsertingKey(null);
      }
    },
    [onInsertAsset, onClose]
  );

  // Drag start handler: hide overlay pointer events so user can drop directly on canvas
  const handleAssetDragStart = (e, asset) => {
    e.stopPropagation();
    const serialized = JSON.stringify(asset);
    try {
      e.dataTransfer.setData('application/x-image-convert-asset', serialized);
      e.dataTransfer.effectAllowed = 'copy';
    } catch {
      // ignore
    }
    window.__draggedAssetPayload = asset;
    setIsDraggingAsset(true);
  };

  const handleAssetDragEnd = () => {
    setIsDraggingAsset(false);
    setTimeout(() => {
      if (window.__draggedAssetPayload) {
        window.__draggedAssetPayload = null;
      }
    }, 200);
  };

  if (!isOpen) return null;

  const displayedSidebarFavorites = favorites.filter((f) => {
    if (activeTab === 'all') return true;
    if (activeTab === 'photos') return f.assetType === 'photo';
    if (activeTab === 'icons') return f.assetType === 'icon';
    if (activeTab === 'shapes') return f.assetType === 'shape';
    if (activeTab === 'illustrations') return f.assetType === 'illustration';
    return true;
  });

  const displayedSidebarRecent = recentAssets.filter((r) => {
    if (activeTab === 'all') return true;
    if (activeTab === 'photos') return r.assetType === 'photo';
    if (activeTab === 'icons') return r.assetType === 'icon';
    if (activeTab === 'shapes') return r.assetType === 'shape';
    if (activeTab === 'illustrations') return r.assetType === 'illustration';
    return true;
  });

  const renderPhotoCard = (photo) => {
    const isFav = favoriteKeySet.has(photo.key);
    const isSel = selectedItem?.key === photo.key;
    const isDemoPhoto = photo.isDemo !== false && photo.providerId !== 'unsplash';
    const rawCredit = photo.photographerName || 'Demo Studio';
    const cleanCreditName = rawCredit.replace(/\s*\(Sample\)$/i, '').trim() || rawCredit;
    return (
      <div
        key={photo.key}
        role="button"
        tabIndex={0}
        className={`${styles.photoCard} ${isSel ? styles.photoCardSelected : ''}`}
        draggable
        onDragStart={(e) => handleAssetDragStart(e, photo)}
        onDragEnd={handleAssetDragEnd}
        onClick={() => setSelectedItem(photo)}
        onDoubleClick={() => prepareAndInsertAsset(photo, { center: true })}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            prepareAndInsertAsset(photo, { center: true });
          } else if (e.key === ' ') {
            e.preventDefault();
            setSelectedItem(photo);
          }
        }}
        data-testid={`asset-photo-${photo.id}`}
        data-selected={isSel ? 'true' : 'false'}
        title={`${photo.title || 'Sample Photo'} — Click to select, double-click or drag to insert`}
      >
        <div className={styles.photoThumbWrap}>
          <img
            src={photo.thumbUrl}
            alt={photo.alt || photo.title || 'Sample photo'}
            decoding="async"
            className={styles.photoThumb}
            draggable={false}
          />
          <button
            type="button"
            className={`${styles.favBtn} ${isFav ? styles.favBtnActive : ''}`}
            onClick={(e) => handleToggleFav(e, photo)}
            title={isFav ? 'Remove from Favorites' : 'Save to Favorites'}
            aria-label="Toggle Favorite"
            data-testid={`fav-btn-${photo.key}`}
          >
            <Heart size={13} fill={isFav ? 'currentColor' : 'none'} />
          </button>
          {isSel && (
            <span
              className={styles.selectedCheck}
              data-testid={`photo-selected-check-${photo.id}`}
              aria-label="Selected photo"
            >
              <Check size={12} strokeWidth={3} />
            </span>
          )}
        </div>
        <div className={styles.photoAttributionBar}>
          <span className={styles.photoCardTitle} title={photo.title}>
            {photo.title}
          </span>
          {isDemoPhoto ? (
            <span
              className={styles.photoSampleCredit}
              title="Illustrative demo photographer credit for local sample image"
            >
              Demo sample · {cleanCreditName}
            </span>
          ) : (
            <span className={styles.photoSampleCredit}>
              Photo by{' '}
              <a
                href={photo.photographerUrl || 'https://unsplash.com'}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className={styles.attrLink}
              >
                {cleanCreditName}
              </a>{' '}
              on Unsplash
            </span>
          )}
        </div>
      </div>
    );
  };

  const renderIconCard = (icon) => {
    const isFav = favoriteKeySet.has(icon.key);
    const isSel = selectedItem?.key === icon.key;
    const svgPreview = renderIconPreviewSvg(icon);
    if (!svgPreview) return null;
    return (
      <div
        key={icon.key}
        role="button"
        tabIndex={0}
        className={`${styles.iconCard} ${isSel ? styles.cardSelected : ''}`}
        draggable
        onDragStart={(e) => handleAssetDragStart(e, icon)}
        onDragEnd={handleAssetDragEnd}
        onClick={() => setSelectedItem(icon)}
        onDoubleClick={() => prepareAndInsertAsset(icon, { center: true })}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setSelectedItem(icon);
          }
        }}
        title={`${icon.title || icon.name} (${icon.collectionName})`}
        data-selected={isSel ? 'true' : 'false'}
        data-testid={`asset-icon-${icon.id}`}
      >
        {svgPreview}
        <span className={styles.iconLabel}>{icon.name}</span>
        <button
          type="button"
          className={`${styles.favBtnSmall} ${isFav ? styles.favBtnActive : ''}`}
          onClick={(e) => handleToggleFav(e, icon)}
          title={isFav ? 'Remove from Favorites' : 'Save to Favorites'}
          aria-label="Toggle Favorite"
          data-testid={`fav-btn-${icon.key}`}
        >
          <Heart size={11} fill={isFav ? 'currentColor' : 'none'} />
        </button>
      </div>
    );
  };

  const renderShapeCard = (shape) => {
    const isFav = favoriteKeySet.has(shape.key);
    return (
      <div
        key={shape.key}
        className={styles.shapeCard}
        draggable
        onDragStart={(e) => handleAssetDragStart(e, shape)}
        onDragEnd={handleAssetDragEnd}
        onClick={() => prepareAndInsertAsset(shape)}
        onDoubleClick={() => prepareAndInsertAsset(shape, { center: true })}
        data-testid={`asset-shape-${shape.shapeType}`}
        title={shape.name}
      >
        <svg viewBox="0 0 64 64" className={styles.shapeThumbSvg}>
          {renderShapePreviewSvg(shape.shapeType)}
        </svg>
        <span className={styles.cardLabel}>{shape.name}</span>
        <button
          type="button"
          className={`${styles.favBtnSmall} ${isFav ? styles.favBtnActive : ''}`}
          onClick={(e) => handleToggleFav(e, shape)}
          title={isFav ? 'Remove from Favorites' : 'Save to Favorites'}
          aria-label="Toggle Favorite"
        >
          <Heart size={11} fill={isFav ? 'currentColor' : 'none'} />
        </button>
      </div>
    );
  };

  const renderIllustrationCard = (illus) => {
    const isFav = favoriteKeySet.has(illus.key);
    return (
      <div
        key={illus.key}
        className={styles.illustrationCard}
        draggable
        onDragStart={(e) => handleAssetDragStart(e, illus)}
        onDragEnd={handleAssetDragEnd}
        onClick={() => prepareAndInsertAsset(illus)}
        onDoubleClick={() => prepareAndInsertAsset(illus, { center: true })}
        data-testid={`asset-illus-${illus.key}`}
        title={illus.name}
      >
        {renderIllustrationPreviewSvg(illus)}
        <span className={styles.cardLabel}>{illus.name}</span>
        <button
          type="button"
          className={`${styles.favBtnSmall} ${isFav ? styles.favBtnActive : ''}`}
          onClick={(e) => handleToggleFav(e, illus)}
          title={isFav ? 'Remove from Favorites' : 'Save to Favorites'}
          aria-label="Toggle Favorite"
        >
          <Heart size={11} fill={isFav ? 'currentColor' : 'none'} />
        </button>
      </div>
    );
  };

  const bodyContent = (
    <>
      {/* Category Tabs */}
        <div className={styles.tabsRow} role="tablist" aria-label="Asset Categories">
          {TOP_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`${styles.tabBtn} ${isActive ? styles.tabBtnActive : ''}`}
                onClick={() => handleTabChange(tab.id)}
                data-testid={`assets-tab-${tab.id}`}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search Bar + Attribution/Filters */}
        <div className={styles.searchBarRow}>
          <div className={styles.searchInputWrap}>
            <Search size={15} className={styles.searchIcon} />
            <input
              ref={searchInputRef}
              type="text"
              className={styles.searchInput}
              placeholder={
                activeTab === 'photos'
                  ? activePhotoProvider.searchPlaceholder
                  : activeTab === 'icons'
                    ? 'Search Iconify icons (e.g. home, arrow, user)...'
                    : 'Search assets...'
              }
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPhotoPage(1);
                setSelectedItem(null);
                if (sidebarMode !== 'browse') setSidebarMode('browse');
              }}
              onKeyDown={(e) => {
                e.stopPropagation();
                e.nativeEvent?.stopImmediatePropagation?.();
              }}
              data-testid="assets-search-input"
            />
            {searchQuery && (
              <button
                type="button"
                className={styles.clearSearchBtn}
                onClick={() => {
                  setSearchQuery('');
                  setPhotoPage(1);
                  setSelectedItem(null);
                }}
                aria-label="Clear search"
                data-testid="assets-clear-search-btn"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {activeTab === 'photos' && (
            <div className={styles.photoRightMeta}>
              <select
                value={photoOrientation}
                onChange={(e) => {
                  setPhotoOrientation(e.target.value);
                  setPhotoPage(1);
                  setSelectedItem(null);
                  if (sidebarMode !== 'browse') setSidebarMode('browse');
                }}
                className={styles.filterSelect}
                aria-label="Filter by orientation"
                data-testid="photos-orientation-select"
              >
                {ORIENTATIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
              {activePhotoProvider.isDemo ? (
                <span
                  className={styles.demoLibraryBadge}
                  data-testid="photo-provider-badge"
                  title={activePhotoProvider.attributionDisclaimer}
                >
                  DEMO PHOTO LIBRARY
                </span>
              ) : (
                <a
                  href={activePhotoProvider.badgeHref || 'https://unsplash.com'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.unsplashCredit}
                  data-testid="photo-provider-badge"
                >
                  Powered by <strong>Unsplash</strong>
                  <ExternalLink size={11} />
                </a>
              )}
            </div>
          )}

          {activeTab === 'icons' && (
            <div className={styles.photoRightMeta}>
              <select
                value={iconStyle}
                onChange={(e) => setIconStyle(e.target.value)}
                className={styles.filterSelect}
                aria-label="Icon style"
                data-testid="icons-style-select"
              >
                <option value="all">All Styles</option>
                <option value="outline">Outline</option>
                <option value="solid">Solid / Filled</option>
              </select>
            </div>
          )}
        </div>

        {/* Body: Sidebar + Scrollable Grid */}
        <div className={styles.body}>
          {/* Left Sub-navigation */}
          <aside className={styles.sidebar}>
            {activeTab === 'photos' && (
              <div className={styles.sidebarGroup}>
                {PHOTO_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className={`${styles.sidebarItem} ${
                      sidebarMode === 'browse' && photoCat === cat.id ? styles.sidebarItemActive : ''
                    }`}
                    onClick={() => {
                      setSidebarMode('browse');
                      setPhotoCat(cat.id);
                      setPhotoPage(1);
                      setSelectedItem(null);
                    }}
                    data-testid={`photo-cat-${cat.id}`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            )}

            {activeTab === 'icons' && (
              <div className={styles.sidebarGroup}>
                <div className={styles.sidebarHeading}>Collections</div>
                {ICONIFY_COLLECTIONS.map((col) => (
                  <button
                    key={col.prefix}
                    type="button"
                    className={`${styles.sidebarItem} ${sidebarMode === 'browse' && iconCollection === col.prefix ? styles.sidebarItemActive : ''
                      }`}
                    onClick={() => {
                      setSidebarMode('browse');
                      setIconCollection(col.prefix);
                    }}
                  >
                    {col.name}
                  </button>
                ))}
                <div className={styles.sidebarDivider} />
                <div className={styles.sidebarHeading}>Categories</div>
                {ICON_CATEGORIES.map((ic) => (
                  <button
                    key={ic.id}
                    type="button"
                    className={`${styles.sidebarItem} ${sidebarMode === 'browse' && iconCatQuery === ic.query ? styles.sidebarItemActive : ''
                      }`}
                    onClick={() => {
                      setSidebarMode('browse');
                      setIconCatQuery(ic.query);
                      setSearchQuery(ic.query);
                    }}
                  >
                    {ic.label}
                  </button>
                ))}
              </div>
            )}

            {activeTab === 'illustrations' && (
              <div className={styles.sidebarGroup}>
                {ILLUSTRATION_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className={`${styles.sidebarItem} ${sidebarMode === 'browse' && illusCategory === cat.id ? styles.sidebarItemActive : ''
                      }`}
                    onClick={() => {
                      setSidebarMode('browse');
                      setIllusCategory(cat.id);
                    }}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            )}

            {(activeTab === 'all' || activeTab === 'shapes' || activeTab === 'plugins') && (
              <div className={styles.sidebarGroup}>
                <button
                  type="button"
                  className={`${styles.sidebarItem} ${sidebarMode === 'browse' ? styles.sidebarItemActive : ''}`}
                  onClick={() => setSidebarMode('browse')}
                >
                  Browse All
                </button>
              </div>
            )}

            <div className={styles.sidebarDivider} />

            <div className={styles.sidebarGroup}>
              <button
                type="button"
                className={`${styles.sidebarItem} ${sidebarMode === 'recent' ? styles.sidebarItemActive : ''}`}
                onClick={() => setSidebarMode('recent')}
                data-testid="assets-sidebar-recent"
              >
                <Clock size={13} />
                <span>Recent ({displayedSidebarRecent.length})</span>
              </button>
              <button
                type="button"
                className={`${styles.sidebarItem} ${sidebarMode === 'favorites' ? styles.sidebarItemActive : ''}`}
                onClick={() => setSidebarMode('favorites')}
                data-testid="assets-sidebar-favorites"
              >
                <Heart size={13} />
                <span>Favorites ({displayedSidebarFavorites.length})</span>
              </button>
            </div>
          </aside>

          {/* Main Content Area */}
          <div className={styles.contentArea}>
            {/* RECENT OR FAVORITES VIEW */}
            {sidebarMode !== 'browse' && (
              <div className={styles.sectionWrap}>
                <div className={styles.photoStatusBar}>
                  <h3 className={styles.sectionTitle}>
                    {sidebarMode === 'favorites'
                      ? `Favorite Assets (${displayedSidebarFavorites.length})`
                      : activeTab === 'photos'
                        ? `Recent Photos (${displayedSidebarRecent.length})`
                        : `Recently Used Assets (${displayedSidebarRecent.length})`}
                  </h3>
                  <button
                    type="button"
                    className={styles.textLinkBtn}
                    onClick={() => setSidebarMode('browse')}
                    data-testid="assets-back-to-browse-btn"
                  >
                    Browse All
                  </button>
                </div>
                {(sidebarMode === 'favorites' ? displayedSidebarFavorites : displayedSidebarRecent).length === 0 ? (
                  <div className={styles.emptyState} data-testid="photos-recent-empty">
                    {sidebarMode === 'favorites'
                      ? 'No favorites yet. Click the heart icon on any asset to save it here.'
                      : 'No recently inserted assets yet. Insert a photo to see it here.'}
                  </div>
                ) : (
                  <div className={activeTab === 'photos' ? styles.photosGrid : styles.mixedGrid} data-testid="photos-recent-grid">
                    {(sidebarMode === 'favorites' ? displayedSidebarFavorites : displayedSidebarRecent).map((item) => {
                      if (item.assetType === 'photo') return renderPhotoCard(item);
                      if (item.assetType === 'icon') return renderIconCard(item);
                      if (item.assetType === 'shape') return renderShapeCard(item);
                      if (item.assetType === 'illustration') return renderIllustrationCard(item);
                      return null;
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ALL TAB */}
            {sidebarMode === 'browse' && activeTab === 'all' && (
              <div className={styles.allTabWrap}>
                {recentAssets.length > 0 && !debouncedQuery && (
                  <div className={styles.sectionWrap}>
                    <h3 className={styles.sectionTitle}>Recently Used</h3>
                    <div className={styles.mixedGrid}>
                      {recentAssets.slice(0, 6).map((item) => {
                        if (item.assetType === 'photo') return renderPhotoCard(item);
                        if (item.assetType === 'icon') return renderIconCard(item);
                        if (item.assetType === 'shape') return renderShapeCard(item);
                        if (item.assetType === 'illustration') return renderIllustrationCard(item);
                        return null;
                      })}
                    </div>
                  </div>
                )}

                <div className={styles.sectionWrap}>
                  <h3 className={styles.sectionTitle}>Shapes</h3>
                  <div className={styles.shapesGrid}>{filteredShapes.slice(0, 8).map(renderShapeCard)}</div>
                </div>

                <div className={styles.sectionWrap}>
                  <h3 className={styles.sectionTitle}>Illustrations</h3>
                  <div className={styles.shapesGrid}>
                    {filteredIllustrations.slice(0, 6).map(renderIllustrationCard)}
                  </div>
                </div>

                <div className={styles.sectionWrap}>
                  <h3 className={styles.sectionTitle}>Popular Icons</h3>
                  {iconsLoading ? (
                    <div className={styles.loadingRow}>
                      <Loader2 size={16} className={styles.spinner} /> Loading icons...
                    </div>
                  ) : iconsError ? (
                    <div className={styles.errorBanner}>
                      <AlertCircle size={15} />
                      <span>{iconsError}</span>
                      <button type="button" className={styles.retryBtn} onClick={handleRetryIcons} data-testid="icons-retry-btn">
                        Retry
                      </button>
                    </div>
                  ) : icons.length === 0 ? (
                    <div className={styles.emptyState}>No icons available for this query.</div>
                  ) : (
                    <div className={styles.iconsGrid}>{icons.slice(0, 16).map(renderIconCard)}</div>
                  )}
                </div>

                <div className={styles.sectionWrap}>
                  <h3 className={styles.sectionTitle}>
                    {activePhotoProvider.isDemo ? 'Demo Photo Library' : 'Unsplash Photos'}
                  </h3>
                  {photosError ? (
                    <div className={styles.errorBanner}>
                      <AlertCircle size={15} />
                      <span>{photosError}</span>
                      <button type="button" className={styles.retryBtn} onClick={handleRetryPhotos} data-testid="photos-retry-btn">
                        Retry
                      </button>
                    </div>
                  ) : (
                    <div className={styles.photosGrid}>{photos.slice(0, 6).map(renderPhotoCard)}</div>
                  )}
                </div>
              </div>
            )}

            {/* PHOTOS TAB */}
            {sidebarMode === 'browse' && activeTab === 'photos' && (() => {
              const activeCategoryObj = PHOTO_CATEGORIES.find((c) => c.id === photoCat);
              const orientationLabel = ORIENTATIONS.find((o) => o.id === photoOrientation)?.label || '';
              const statusPrefix = `${photoTotalCount} ${photoTotalCount === 1 ? 'photo' : 'photos'}`;
              const statusFilterDesc = [
                debouncedQuery ? `for "${debouncedQuery}"` : null,
                photoCat !== 'all' && activeCategoryObj ? `in ${activeCategoryObj.label}` : null,
                photoOrientation ? `(${orientationLabel})` : null,
              ]
                .filter(Boolean)
                .join(' ');
              const paginationItems = buildPaginationItems(photoPage, photoTotalPages);

              return (
                <div className={styles.sectionWrap}>
                  <div className={styles.photoStatusBar}>
                    <span className={styles.photoResultSummary} data-testid="photos-result-summary">
                      {statusPrefix}
                      {statusFilterDesc ? ` ${statusFilterDesc}` : ''}
                    </span>
                    <span className={styles.photoAttributionNote}>
                      {activePhotoProvider.attributionDisclaimer}
                    </span>
                  </div>

                  {photosLoading && photos.length === 0 ? (
                    <div className={styles.photosGrid} data-testid="photos-loading-skeleton">
                      {Array.from({ length: PHOTOS_PER_PAGE }).map((_, i) => (
                        <div key={i} className={styles.photoSkeleton} />
                      ))}
                    </div>
                  ) : photosError ? (
                    <div className={styles.errorState} data-testid="photos-error-state">
                      <AlertCircle size={24} />
                      <p>{photosError}</p>
                      <button type="button" className={styles.retryBtn} onClick={handleRetryPhotos} data-testid="photos-retry-btn">
                        Retry
                      </button>
                    </div>
                  ) : photos.length === 0 ? (
                    <div className={styles.emptyState} data-testid="photos-empty-state">
                      <ImageIcon size={28} />
                      <p>
                        {debouncedQuery
                          ? `No demo photos found matching "${debouncedQuery}".`
                          : 'No demo photos match the selected filters.'}
                      </p>
                      <button
                        type="button"
                        className={styles.retryBtn}
                        onClick={handleResetPhotoFilters}
                        data-testid="photos-empty-reset-btn"
                      >
                        Reset Filters
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className={styles.photosGrid} data-testid="photos-grid">
                        {photos.map(renderPhotoCard)}
                      </div>

                      {photoTotalPages > 1 && (
                        <nav
                          className={styles.paginationBar}
                          aria-label="Photo gallery pagination"
                          data-testid="photos-pagination"
                        >
                          <button
                            type="button"
                            className={styles.pageNavBtn}
                            onClick={() => handlePhotoPageChange(photoPage - 1)}
                            disabled={photoPage <= 1 || photosLoading}
                            aria-label="Previous page"
                            data-testid="photos-page-prev"
                          >
                            <ChevronLeft size={14} />
                          </button>

                          {paginationItems.map((item, idx) =>
                            typeof item === 'string' ? (
                              <span key={`${item}-${idx}`} className={styles.pageEllipsis}>
                                &hellip;
                              </span>
                            ) : (
                              <button
                                key={item}
                                type="button"
                                className={`${styles.pageNumBtn} ${item === photoPage ? styles.pageNumBtnActive : ''}`}
                                onClick={() => handlePhotoPageChange(item)}
                                aria-current={item === photoPage ? 'page' : undefined}
                                data-testid={`photos-page-${item}`}
                              >
                                {item}
                              </button>
                            )
                          )}

                          <button
                            type="button"
                            className={styles.pageNavBtn}
                            onClick={() => handlePhotoPageChange(photoPage + 1)}
                            disabled={photoPage >= photoTotalPages || photosLoading}
                            aria-label="Next page"
                            data-testid="photos-page-next"
                          >
                            <ChevronRight size={14} />
                          </button>
                        </nav>
                      )}
                    </>
                  )}
                </div>
              );
            })()}

            {/* ICONS TAB */}
            {sidebarMode === 'browse' && activeTab === 'icons' && (
              <div className={styles.sectionWrap}>
                {iconsLoading ? (
                  <div className={styles.iconsGrid}>
                    {Array.from({ length: 24 }).map((_, i) => (
                      <div key={i} className={styles.iconSkeleton} />
                    ))}
                  </div>
                ) : iconsError ? (
                  <div className={styles.errorState} data-testid="icons-error-state">
                    <AlertCircle size={24} />
                    <p>{iconsError}</p>
                    <button type="button" className={styles.retryBtn} onClick={handleRetryIcons} data-testid="icons-retry-btn">
                      Retry
                    </button>
                  </div>
                ) : icons.length === 0 ? (
                  <div className={styles.emptyState} data-testid="icons-empty-state">
                    No icons found. Try a different keyword or collection.
                  </div>
                ) : (
                  <div className={styles.iconsGrid} data-testid="icons-grid">
                    {icons.map(renderIconCard)}
                  </div>
                )}
              </div>
            )}

            {/* SHAPES TAB */}
            {sidebarMode === 'browse' && activeTab === 'shapes' && (
              <div className={styles.sectionWrap}>
                {filteredShapes.length === 0 ? (
                  <div className={styles.emptyState}>No shapes matching &ldquo;{searchQuery}&rdquo;.</div>
                ) : (
                  <div className={styles.shapesGrid}>{filteredShapes.map(renderShapeCard)}</div>
                )}
              </div>
            )}

            {/* ILLUSTRATIONS TAB */}
            {sidebarMode === 'browse' && activeTab === 'illustrations' && (
              <div className={styles.sectionWrap}>
                {filteredIllustrations.length === 0 ? (
                  <div className={styles.emptyState}>No illustrations matching &ldquo;{searchQuery}&rdquo;.</div>
                ) : (
                  <div className={styles.shapesGrid}>{filteredIllustrations.map(renderIllustrationCard)}</div>
                )}
              </div>
            )}

            {/* PLUGINS TAB */}
            {sidebarMode === 'browse' && activeTab === 'plugins' && (
              <div className={styles.pluginsGrid}>
                {PLUGIN_INTEGRATIONS.map((pl) => (
                  <div key={pl.id} className={styles.pluginCard}>
                    <div className={styles.pluginHeader}>
                      <span className={styles.pluginName}>{pl.name}</span>
                      <span className={styles.comingSoonBadge}>{pl.status}</span>
                    </div>
                    <p className={styles.pluginDesc}>{pl.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className={styles.footer}>
          <div className={styles.footerLeft}>
            {insertingKey ? (
              <span className={styles.insertingStatus}>
                <Loader2 size={14} className={styles.spinner} /> Inserting asset...
              </span>
            ) : selectedItem ? (
              <span className={styles.selectedStatus} data-testid="assets-selected-status">
                Selected: {selectedItem.title || selectedItem.name}
                {selectedItem.width && selectedItem.height ? ` (${selectedItem.width}×${selectedItem.height})` : ''}
              </span>
            ) : (
              <span className={styles.hintStatus}>
                {activeTab === 'photos'
                  ? 'Click a photo to select, double-click to insert, or drag onto canvas'
                  : activeTab === 'icons'
                    ? 'Click an icon to select, double-click to insert, or drag onto canvas'
                    : 'Click or double-click an asset to insert, or drag directly onto the canvas'}
              </span>
            )}
          </div>
          <div className={styles.footerActions}>
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={onClose}
              data-testid="assets-cancel-btn"
            >
              Cancel
            </button>
            {(activeTab === 'photos' || activeTab === 'icons' || selectedItem) && (
              <button
                type="button"
                className={styles.addBtn}
                disabled={!selectedItem || Boolean(insertingKey)}
                onClick={() =>
                  selectedItem &&
                  prepareAndInsertAsset(
                    selectedItem,
                    selectedItem.assetType === 'icon' ? { center: true } : {}
                  )
                }
                data-testid="assets-insert-selected-btn"
              >
                <Plus size={14} />
                <span>
                  {selectedShapeCount > 0 && selectedItem?.assetType === 'photo'
                    ? 'Fill Selected Shape'
                    : 'Insert Selected'}
                </span>
              </button>
            )}
          </div>
        </div>
    </>
  );

  if (embedded) {
    return (
      <div
        className={`${styles.overlayModal} ${styles.embeddedOverlayModal}`}
        data-testid="assets-overlay"
      >
        {selectedShapeCount > 0 && (
          <div className={styles.embeddedHintBar} data-testid="shape-fill-hint">
            {selectedShapeCount === 1
              ? 'Tip: Select or drag a photo to fill the selected shape'
              : `Tip: Select or drag a photo to fill ${selectedShapeCount} selected shapes`}
          </div>
        )}
        {bodyContent}
      </div>
    );
  }

  return (
    <div
      className={`${styles.overlayBackdrop} ${isDraggingAsset ? styles.overlayDraggingPassThrough : ''}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      data-testid="assets-overlay-backdrop"
    >
      <div
        ref={modalRef}
        className={styles.overlayModal}
        role="dialog"
        aria-modal="false"
        aria-label="Assets Library"
        data-testid="assets-overlay"
        style={
          modalPos
            ? {
              position: 'fixed',
              left: `${modalPos.x}px`,
              top: `${modalPos.y}px`,
              margin: 0,
              animation: 'none',
            }
            : undefined
        }
      >
        <div
          className={styles.header}
          onPointerDown={handleHeaderPointerDown}
          onDoubleClick={(e) => {
            if (e.target.closest('button, input, select, a')) return;
            handleResetModalPos();
          }}
          title="Drag to move Assets window (Double-click to center)"
          data-testid="assets-modal-header"
        >
          <div className={styles.headerTitleWrap}>
            <div className={styles.headerIconBadge}>
              <LayoutGrid size={16} />
            </div>
            <h2 className={styles.headerTitle}>Assets</h2>
            <span className={styles.dragWindowPill}>
              Drag to move Assets window (Double-click to center)
            </span>
            {selectedShapeCount > 0 && (
              <span className={styles.shapeFillBanner} data-testid="shape-fill-hint">
                {selectedShapeCount === 1
                  ? 'Tip: Select or drag a photo to fill the selected shape'
                  : `Tip: Select or drag a photo to fill ${selectedShapeCount} selected shapes`}
              </span>
            )}
          </div>
          <div className={styles.headerActions}>
            {modalPos && (
              <button
                type="button"
                className={styles.closeBtn}
                onClick={handleResetModalPos}
                title="Reset modal position"
                aria-label="Reset Assets position"
                data-testid="assets-reset-pos-btn"
              >
                <RotateCcw size={14} />
              </button>
            )}
            <button
              type="button"
              className={styles.closeBtn}
              onClick={onClose}
              aria-label="Close Assets"
              data-testid="assets-close-btn"
            >
              <X size={16} />
            </button>
          </div>
        </div>
        {bodyContent}
      </div>
    </div>
  );
}

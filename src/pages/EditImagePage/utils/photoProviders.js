/**
 * Photo Provider Architecture
 *
 * Clean, provider-agnostic contract separating UI & canvas insertion from
 * where photos are sourced. Swap between DemoPhotoProvider (bundled offline
 * library active now) and UnsplashPhotoProvider (future backend /api/unsplash/*
 * proxy integration) with zero changes to AssetsOverlay or canvas layer logic.
 *
 * Future Unsplash integration readiness:
 * - Standardized query params: { query, category, orientation, page, perPage, orderBy, signal }
 * - Standardized item fields: thumbUrl, regularUrl, fullUrl, photographerName,
 *   photographerUrl, htmlLink, downloadLocation, width, height, orientation, isDemo
 * - Provider lifecycle hooks: searchPhotos(), trackDownload()
 */

import { DEMO_PHOTOS, DEMO_PHOTO_CATEGORIES } from './demoPhotosData';

/**
 * Shared Category definitions (supports both Demo & Unsplash providers)
 */
export const PHOTO_CATEGORIES = DEMO_PHOTO_CATEGORIES;

/**
 * Normalize a raw photo object into the shared Photoshop Studio PhotoAsset contract.
 */
export function normalizePhotoAsset(raw, providerId = 'demo') {
  const isDemo = providerId === 'demo';
  const w = Number(raw.width) || 900;
  const h = Number(raw.height) || 600;
  const ratio = w / Math.max(1, h);
  const orientation =
    raw.orientation ||
    (Math.abs(ratio - 1) <= 0.14 ? 'squarish' : ratio > 1 ? 'landscape' : 'portrait');

  return {
    key: `photo:${raw.id}`,
    id: raw.id,
    assetType: 'photo',
    providerId,
    isDemo,
    title: raw.title || raw.alt || (isDemo ? 'Sample Photo' : 'Photo'),
    filename: raw.filename || `${raw.id || 'photo'}.jpg`,
    alt: raw.alt || raw.title || (isDemo ? 'Illustrative demo sample photo' : 'Stock photo'),
    category: raw.category || 'all',
    categoryLabel: raw.categoryLabel || '',
    keywords: Array.isArray(raw.keywords) ? raw.keywords : [],
    width: w,
    height: h,
    orientation,
    thumbUrl: raw.thumbUrl || raw.url,
    regularUrl: raw.regularUrl || raw.url,
    fullUrl: raw.fullUrl || raw.url,
    // Attribution metadata: demo entries never fake Unsplash links or Unsplash credits
    photographerName: raw.photographerName || (isDemo ? 'Illustrative Sample' : 'Photographer'),
    creditLabel: isDemo
      ? raw.creditLabel || `Illustrative sample · ${raw.photographerName || 'Demo Studio'}`
      : raw.creditLabel || `Photo by ${raw.photographerName || 'Photographer'} on Unsplash`,
    photographerUrl: isDemo ? null : (raw.photographerUrl || 'https://unsplash.com'),
    htmlLink: isDemo ? null : (raw.htmlLink || 'https://unsplash.com'),
    downloadLocation: isDemo ? null : (raw.downloadLocation || null),
  };
}

/**
 * DemoPhotoProvider — Working offline local demo photo library (active default).
 */
export const DemoPhotoProvider = {
  id: 'demo',
  name: 'Demo Photo Library',
  isDemo: true,
  badgeText: 'DEMO PHOTO LIBRARY',
  searchPlaceholder: 'Search demo photos (e.g. nature, coffee, desk, architecture)...',
  attributionDisclaimer: 'Illustrative sample credits — bundled offline demo library.',
  categories: DEMO_PHOTO_CATEGORIES,

  /**
   * Search and filter bundled local demo photos with full keyword, category,
   * orientation, and pagination support.
   */
  async searchPhotos({
    query = '',
    category = 'all',
    categoryQuery = '',
    orientation = '',
    page = 1,
    perPage = 6,
    signal,
  } = {}) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const q = String(query || '').trim().toLowerCase();
    const qTokens = q ? q.split(/\s+/).filter(Boolean) : [];
    const activeCat = category && category !== 'all'
      ? category
      : (() => {
        if (!categoryQuery) return 'all';
        const found = DEMO_PHOTO_CATEGORIES.find((c) => c.query === categoryQuery || c.id === categoryQuery);
        return found ? found.id : 'all';
      })();

    const filtered = DEMO_PHOTOS.filter((photo) => {
      if (activeCat !== 'all' && photo.category !== activeCat) {
        return false;
      }
      if (orientation && photo.orientation !== orientation) {
        return false;
      }
      if (qTokens.length > 0) {
        const haystack = [
          photo.title,
          photo.filename,
          photo.category,
          photo.categoryLabel,
          photo.photographerName,
          photo.alt,
          ...(photo.keywords || []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        return qTokens.every((token) => haystack.includes(token));
      }
      return true;
    });

    const total = filtered.length;
    const safePerPage = Math.max(1, Number(perPage) || 6);
    const totalPages = Math.max(1, Math.ceil(total / safePerPage));
    const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
    const startIdx = (safePage - 1) * safePerPage;
    const pageSlice = filtered.slice(startIdx, startIdx + safePerPage);

    return {
      results: pageSlice.map((p) => normalizePhotoAsset(p, 'demo')),
      page: safePage,
      perPage: safePerPage,
      totalPages,
      total,
      providerId: 'demo',
      isDemo: true,
    };
  },

  /**
   * Demo provider intentionally performs zero external download-tracking calls.
   */
  async trackDownload() {
    return { tracked: false, providerId: 'demo' };
  },
};

const unsplashCache = new Map();

/**
 * UnsplashPhotoProvider — Production-ready adapter for `/api/unsplash/*`.
 * Not active by default while Unsplash API credentials are unconfigured.
 * Contains ZERO hardcoded/mock API responses; communicates only with real backend proxy.
 */
export const UnsplashPhotoProvider = {
  id: 'unsplash',
  name: 'Unsplash',
  isDemo: false,
  badgeText: 'Powered by Unsplash',
  badgeHref: 'https://unsplash.com/?utm_source=photoshop_studio&utm_medium=referral',
  searchPlaceholder: 'Search photos on Unsplash...',
  attributionDisclaimer: 'Photos provided via Unsplash API with required creator attribution.',
  categories: DEMO_PHOTO_CATEGORIES.map((c) => ({
    ...c,
    query:
      c.id === 'people'
        ? 'people portrait'
        : c.id === 'business'
          ? 'business office'
          : c.id === 'food'
            ? 'food drink'
            : c.id === 'travel'
              ? 'travel landscape'
              : c.id === 'architecture'
                ? 'architecture building'
                : c.id === 'backgrounds'
                  ? 'minimal background gradient'
                  : c.id === 'textures'
                    ? 'texture pattern'
                    : c.query,
  })),

  async searchPhotos({
    query = '',
    category = 'all',
    categoryQuery = '',
    orientation = '',
    page = 1,
    perPage = 6,
    orderBy = 'popular',
    signal,
  } = {}) {
    const resolvedCategoryQuery =
      categoryQuery ||
      (category && category !== 'all'
        ? this.categories.find((c) => c.id === category)?.query || category
        : '');

    const effectiveQuery = [String(query || '').trim(), String(resolvedCategoryQuery || '').trim()]
      .filter(Boolean)
      .join(' ')
      .trim();

    const cacheKey = `${effectiveQuery}|${orientation}|${page}|${perPage}|${orderBy}`;
    if (unsplashCache.has(cacheKey)) {
      return unsplashCache.get(cacheKey);
    }

    let url;
    if (effectiveQuery) {
      const params = new URLSearchParams({
        query: effectiveQuery,
        page: String(page),
        per_page: String(perPage),
      });
      if (orientation) params.set('orientation', orientation);
      url = `/api/unsplash/search?${params.toString()}`;
    } else {
      const params = new URLSearchParams({
        page: String(page),
        per_page: String(perPage),
        order_by: orderBy,
      });
      if (orientation) params.set('orientation', orientation);
      url = `/api/unsplash/photos?${params.toString()}`;
    }

    let res;
    try {
      res = await fetch(url, { signal });
    } catch (networkErr) {
      if (networkErr?.name === 'AbortError') throw networkErr;
      const err = new Error(
        'Unable to reach /api/unsplash. Start the backend API server (npm run dev:server) and ensure UNSPLASH_ACCESS_KEY is configured.'
      );
      err.code = 'UNSPLASH_NETWORK_ERROR';
      throw err;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const fallbackMsg =
        res.status === 503
          ? 'UNSPLASH_ACCESS_KEY is not configured on the server.'
          : res.status === 502 || res.status === 504 || res.status === 404
            ? 'Unsplash API proxy unavailable. Ensure npm run dev:server is running.'
            : `Unsplash error (${res.status})`;
      const err = new Error(data.error || fallbackMsg);
      err.code = data.code || (res.status === 503 ? 'UNSPLASH_NOT_CONFIGURED' : 'UNSPLASH_ERROR');
      throw err;
    }

    const normalized = {
      results: (data.results || []).map((p) => normalizePhotoAsset(p, 'unsplash')),
      page: data.page || page,
      perPage,
      totalPages: data.totalPages || 1,
      total: data.total || (data.results ? data.results.length : 0),
      providerId: 'unsplash',
      isDemo: false,
    };

    unsplashCache.set(cacheKey, normalized);
    return normalized;
  },

  async trackDownload(photoOrLocation) {
    const downloadLocation =
      typeof photoOrLocation === 'string'
        ? photoOrLocation
        : photoOrLocation?.downloadLocation;
    if (!downloadLocation) return { tracked: false, providerId: 'unsplash' };
    try {
      await fetch('/api/unsplash/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ downloadLocation }),
      });
      return { tracked: true, providerId: 'unsplash' };
    } catch {
      return { tracked: false, providerId: 'unsplash' };
    }
  },
};

export const PHOTO_PROVIDERS = {
  demo: DemoPhotoProvider,
  unsplash: UnsplashPhotoProvider,
};

/**
 * Active photo provider configuration.
 * Switch VITE_PHOTO_PROVIDER='unsplash' (or change ACTIVE_PHOTO_PROVIDER_ID)
 * once Unsplash credentials are approved and active on the backend proxy.
 */
export const ACTIVE_PHOTO_PROVIDER_ID =
  import.meta?.env?.VITE_PHOTO_PROVIDER === 'unsplash' ? 'unsplash' : 'demo';

export function getActivePhotoProvider(overrideId = null) {
  const id = overrideId || ACTIVE_PHOTO_PROVIDER_ID;
  return PHOTO_PROVIDERS[id] || DemoPhotoProvider;
}

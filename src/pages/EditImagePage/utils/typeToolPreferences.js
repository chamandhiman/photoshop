export const TYPE_TOOL_PREFS_STORAGE_KEY = 'photoshop_studio_type_tool_prefs_v1';

export const DEFAULT_POINT_TEXT = 'Lorem ipsum';
export const DEFAULT_PARAGRAPH_TEXT =
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.';

export const DEFAULT_TYPE_TOOL_PREFS = Object.freeze({
  pointTextDefault: DEFAULT_POINT_TEXT,
  paragraphTextDefault: DEFAULT_PARAGRAPH_TEXT,
});

function getStorage(storageOverride) {
  if (storageOverride) return storageOverride;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function loadTypeToolPreferences(storageOverride = null) {
  const storage = getStorage(storageOverride);
  if (!storage) return { ...DEFAULT_TYPE_TOOL_PREFS };
  try {
    const raw = storage.getItem(TYPE_TOOL_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_TYPE_TOOL_PREFS };
    const parsed = JSON.parse(raw);
    const point =
      typeof parsed?.pointTextDefault === 'string' && parsed.pointTextDefault.trim().length > 0
        ? parsed.pointTextDefault
        : DEFAULT_POINT_TEXT;
    const paragraph =
      typeof parsed?.paragraphTextDefault === 'string' &&
      parsed.paragraphTextDefault.trim().length > 0
        ? parsed.paragraphTextDefault
        : DEFAULT_PARAGRAPH_TEXT;
    return {
      pointTextDefault: point,
      paragraphTextDefault: paragraph,
    };
  } catch {
    return { ...DEFAULT_TYPE_TOOL_PREFS };
  }
}

export function saveTypeToolPreferences(prefs, storageOverride = null) {
  const point = String(prefs?.pointTextDefault ?? '');
  const paragraph = String(prefs?.paragraphTextDefault ?? '');
  if (!point.trim()) {
    return {
      ok: false,
      error: 'Point Text default cannot be empty.',
    };
  }
  if (!paragraph.trim()) {
    return {
      ok: false,
      error: 'Paragraph Text default cannot be empty.',
    };
  }
  const normalized = {
    pointTextDefault: point,
    paragraphTextDefault: paragraph,
  };
  const storage = getStorage(storageOverride);
  if (storage) {
    try {
      storage.setItem(TYPE_TOOL_PREFS_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore storage quota errors
    }
  }
  return { ok: true, preferences: normalized };
}

export function resetTypeToolPreferences(storageOverride = null) {
  const defaults = { ...DEFAULT_TYPE_TOOL_PREFS };
  const storage = getStorage(storageOverride);
  if (storage) {
    try {
      storage.setItem(TYPE_TOOL_PREFS_STORAGE_KEY, JSON.stringify(defaults));
    } catch {
      // Ignore storage errors
    }
  }
  return defaults;
}

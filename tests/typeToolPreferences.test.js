import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_POINT_TEXT,
  DEFAULT_PARAGRAPH_TEXT,
  loadTypeToolPreferences,
  saveTypeToolPreferences,
  resetTypeToolPreferences,
} from '../src/pages/EditImagePage/utils/typeToolPreferences.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const editDir = path.resolve(__dirname, '../src/pages/EditImagePage');

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test('Type Tool Preferences load, validate, save, persist, and reset defaults', () => {
  const storage = createMemoryStorage();

  const initial = loadTypeToolPreferences(storage);
  assert.equal(initial.pointTextDefault, DEFAULT_POINT_TEXT);
  assert.equal(initial.paragraphTextDefault, DEFAULT_PARAGRAPH_TEXT);

  // Reject empty or whitespace-only values
  const emptyPoint = saveTypeToolPreferences(
    { pointTextDefault: '   ', paragraphTextDefault: 'Custom para' },
    storage
  );
  assert.equal(emptyPoint.ok, false);

  const emptyPara = saveTypeToolPreferences(
    { pointTextDefault: 'Create Your Logo', paragraphTextDefault: '' },
    storage
  );
  assert.equal(emptyPara.ok, false);

  // Save valid custom values and verify persistence
  const saved = saveTypeToolPreferences(
    {
      pointTextDefault: 'Create Your Logo',
      paragraphTextDefault: 'Custom paragraph text for layout preview.',
    },
    storage
  );
  assert.equal(saved.ok, true);

  const reloaded = loadTypeToolPreferences(storage);
  assert.equal(reloaded.pointTextDefault, 'Create Your Logo');
  assert.equal(reloaded.paragraphTextDefault, 'Custom paragraph text for layout preview.');

  // Reset restores defaults
  const reset = resetTypeToolPreferences(storage);
  assert.equal(reset.pointTextDefault, DEFAULT_POINT_TEXT);
  assert.equal(reset.paragraphTextDefault, DEFAULT_PARAGRAPH_TEXT);
  assert.equal(loadTypeToolPreferences(storage).pointTextDefault, DEFAULT_POINT_TEXT);
});

test('EditImagePage creates Point & Paragraph text from Preferences and preserves fontSize on Paragraph box resize', () => {
  const pageSrc = fs.readFileSync(path.join(editDir, 'EditImagePage.jsx'), 'utf8');
  const prefsSrc = fs.readFileSync(path.join(editDir, 'components/PreferencesModal.jsx'), 'utf8');
  const menuSrc = fs.readFileSync(path.join(editDir, 'components/ApplicationMenuBar.jsx'), 'utf8');
  const ctSrc = fs.readFileSync(path.join(editDir, 'components/ContextualToolbar.jsx'), 'utf8');

  assert.ok(pageSrc.includes('const prefs = loadTypeToolPreferences();'));
  assert.ok(pageSrc.includes("const textKind = isParagraph ? 'paragraph' : 'point';"));
  assert.ok(pageSrc.includes('textKind,'));
  assert.ok(pageSrc.includes("const isParagraphLayer = startLayer.textKind === 'paragraph' || startLayer.autoWidth === false;"));
  assert.ok(pageSrc.includes('if (isCorner && !isParagraphLayer)'));
  assert.ok(pageSrc.includes('<PreferencesModal'));

  assert.ok(prefsSrc.includes('data-testid="pref-point-text-input"'));
  assert.ok(prefsSrc.includes('data-testid="pref-paragraph-text-input"'));
  assert.ok(prefsSrc.includes('data-testid="pref-save-btn"'));
  assert.ok(prefsSrc.includes('data-testid="pref-reset-btn"'));
  assert.ok(prefsSrc.includes('modalStyles.modalBackdrop'));
  assert.ok(prefsSrc.includes('modalStyles.modalCard'));
  assert.ok(prefsSrc.includes('createPortal('));
  const prefsCss = fs.readFileSync(path.join(editDir, 'components/PreferencesModal.module.css'), 'utf8');
  assert.ok(prefsCss.includes('background: #121426;'));
  assert.ok(prefsCss.includes('background: #0d0f1e;'));
  assert.ok(prefsCss.includes('background: #0f1122;'));
  assert.ok(menuSrc.includes('data-testid="menu-edit-preferences"'));
  assert.ok(ctSrc.includes('data-testid="btn-type-preferences"'));
});

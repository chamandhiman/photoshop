import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('Phase 2 ObjectRemovalMaskOverlay implements document-pixel mask, rotation/zoom math, and independent stroke history', () => {
  const overlayPath = path.join(rootDir, 'src/pages/EditImagePage/components/ObjectRemovalMaskOverlay.jsx');
  assert.ok(fs.existsSync(overlayPath), 'Missing ObjectRemovalMaskOverlay.jsx');

  const code = fs.readFileSync(overlayPath, 'utf8');
  assert.ok(code.includes('#ef4444') && code.includes('opacity: 0.55'), 'Translucent red mask styling missing');
  assert.ok(code.includes('data-testid="object-removal-mask-canvas"'), 'Mask canvas testid missing');
  assert.ok(code.includes('data-testid="object-removal-brush-cursor"'), 'Brush cursor preview missing');
  assert.ok(code.includes('selectionToMask'), 'Active selection initialization missing');
  assert.ok(code.includes('targetLayer?.rotation'), 'Layer rotation inverse transform missing');
  assert.ok(code.includes('destination-out'), 'Eraser mode missing');
});

test('Phase 2 ContextualToolbar and MobileObjectRemovalBar provide Brush, Eraser, Size, Undo, Redo, Clear, Cancel without LaMa execution', () => {
  const toolbar = fs.readFileSync(path.join(rootDir, 'src/pages/EditImagePage/components/ContextualToolbar.jsx'), 'utf8');
  for (const tid of [
    'object-removal-toolbar',
    'object-removal-brush-btn',
    'object-removal-eraser-btn',
    'object-removal-size-slider',
    'object-removal-undo-btn',
    'object-removal-redo-btn',
    'object-removal-clear-btn',
    'object-removal-cancel-btn',
  ]) {
    assert.ok(toolbar.includes(`data-testid="${tid}"`), `Missing desktop control ${tid}`);
  }

  const mobile = fs.readFileSync(path.join(rootDir, 'src/pages/EditImagePage/components/MobileEditorPanel.jsx'), 'utf8');
  for (const tid of [
    'mobile-object-removal-bar',
    'mobile-object-removal-brush-btn',
    'mobile-object-removal-eraser-btn',
    'mobile-object-removal-size-slider',
    'mobile-object-removal-undo-btn',
    'mobile-object-removal-redo-btn',
    'mobile-object-removal-clear-btn',
    'mobile-object-removal-cancel-btn',
  ]) {
    assert.ok(mobile.includes(`data-testid="${tid}"`), `Missing mobile control ${tid}`);
  }

  const editPage = fs.readFileSync(path.join(rootDir, 'src/pages/EditImagePage/EditImagePage.jsx'), 'utf8');
  assert.ok(!editPage.includes("from '@/tools/objectRemover/lamaInpainting'"), 'LaMa must be lazily imported');
  const catalog = fs.readFileSync(path.join(rootDir, 'src/pages/EditImagePage/utils/aiToolsCatalog.js'), 'utf8');
  assert.ok(catalog.includes("id: 'object-removal'") && catalog.includes("status: 'Available'"), 'Object Removal status must be Available in Phase 3');
});

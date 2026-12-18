import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isProtectedBackgroundLayer } from '../src/pages/EditImagePage/utils/documentManager.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('isProtectedBackgroundLayer uses model metadata rather than layer name', () => {
  // Default locked document Background layer
  assert.equal(
    isProtectedBackgroundLayer({ id: 'background', name: 'Background', type: 'image', isBackground: true, locked: true }),
    true
  );
  assert.equal(
    isProtectedBackgroundLayer({ id: 'background', name: 'Background', type: 'blank', isBackground: true, locked: true }),
    true
  );

  // Ordinary editable layer named "Background" must NOT be treated as protected Background
  assert.equal(
    isProtectedBackgroundLayer({ id: 'shape_1', name: 'Background', type: 'shape', isBackground: false, locked: false }),
    false
  );
  assert.equal(
    isProtectedBackgroundLayer({ id: 'img_1', name: 'Background', type: 'image', locked: false }),
    false
  );

  // Unlocked or converted Background layer becomes editable
  assert.equal(
    isProtectedBackgroundLayer({ id: 'background', name: 'Background', type: 'image', isBackground: true, locked: false }),
    false
  );
  assert.equal(
    isProtectedBackgroundLayer({ id: 'layer_2', name: 'Layer 0', type: 'image', isBackground: false, locked: false }),
    false
  );

  // Normal editable objects (image, shape, text, raster, group)
  for (const layer of [
    { id: 'img_2', name: 'Photo', type: 'image', isBackground: false, locked: false },
    { id: 'rect_1', name: 'Rectangle 1', type: 'shape', shapeType: 'rect', isBackground: false, locked: false },
    { id: 'txt_1', name: 'Title', type: 'text', isBackground: false, locked: false },
    { id: 'ras_1', name: 'Paint', type: 'raster', isBackground: false, locked: false },
    { id: 'grp_1', name: 'Group 1', type: 'group', isGroup: true, isBackground: false, locked: false },
  ]) {
    assert.equal(isProtectedBackgroundLayer(layer), false);
  }
});

test('MobileObjectActionsBar and MobileEditorPanel respect isProtectedBackgroundLayer', () => {
  const barJsx = fs.readFileSync(
    path.join(rootDir, 'src/pages/EditImagePage/components/MobileObjectActionsBar.jsx'),
    'utf8'
  );
  const mobileJsx = fs.readFileSync(
    path.join(rootDir, 'src/pages/EditImagePage/components/MobileEditorPanel.jsx'),
    'utf8'
  );
  const pageJsx = fs.readFileSync(
    path.join(rootDir, 'src/pages/EditImagePage/EditImagePage.jsx'),
    'utf8'
  );

  assert.ok(barJsx.includes('isProtectedBackgroundLayer(selectedLayer)'));
  assert.ok(mobileJsx.includes('const isBgCtx = !isTextCtx && !isBrushCtx && !isPencilCtx && !isShapeCtx && isProtectedBackgroundLayer(selectedLayer);'));
  assert.ok(mobileJsx.includes('!isBgCtx && (selectedLayer?.type === \'image\' || selectedLayer?.type === \'blank\')'));
  assert.ok(mobileJsx.includes('data-testid="mobile-background-panel"'));
  assert.ok(mobileJsx.includes('data-testid="mobile-bg-color-btn"'));
  assert.ok(mobileJsx.includes('data-testid="mobile-bg-opacity-slider"'));
  assert.ok(mobileJsx.includes('data-testid="mobile-bg-unlock-btn"'));
  assert.ok(pageJsx.includes('onOpenCanvasBgModal={() => setShowCanvasBgModal(true)}'));
  assert.ok(pageJsx.includes('onUnlockBackground={() => selectedLayer?.id && handleToggleLockLayer(selectedLayer.id)}'));
});

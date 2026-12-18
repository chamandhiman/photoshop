import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasCopyableStyle, extractLayerStyle } from '../src/pages/EditImagePage/utils/documentManager.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('hasCopyableStyle and extractLayerStyle copy appearance without pixel data', () => {
  const plainImg = { id: 'img_1', type: 'image', opacity: 100, blendMode: 'normal', dataUrl: 'data:image/png;base64,XYZ' };
  assert.equal(hasCopyableStyle(plainImg), false);

  const styledImg = {
    id: 'img_2',
    type: 'image',
    opacity: 75,
    blendMode: 'multiply',
    dataUrl: 'data:image/png;base64,XYZ',
    styles: { dropShadow: { enabled: true, blur: 12, color: '#000000' } },
  };
  assert.equal(hasCopyableStyle(styledImg), true);
  const extractedImgStyle = extractLayerStyle(styledImg);
  assert.equal(extractedImgStyle.opacity, 75);
  assert.equal(extractedImgStyle.blendMode, 'multiply');
  assert.equal(extractedImgStyle.styles.dropShadow.enabled, true);
  assert.equal(extractedImgStyle.dataUrl, undefined);

  const shape = {
    id: 'shape_1',
    type: 'shape',
    shapeType: 'rect',
    fillColor: '#873bfa',
    strokeColor: '#ffffff',
    strokeWidth: 4,
    borderRadius: 12,
    opacity: 90,
  };
  assert.equal(hasCopyableStyle(shape), true);
  const extractedShapeStyle = extractLayerStyle(shape);
  assert.equal(extractedShapeStyle.fillColor, '#873bfa');
  assert.equal(extractedShapeStyle.strokeWidth, 4);
  assert.equal(extractedShapeStyle.borderRadius, 12);
});

test('MobileObjectActionsBar More menu renders contextual actions, Rename modal, and outside-tap close', () => {
  const barJsx = fs.readFileSync(
    path.join(rootDir, 'src/pages/EditImagePage/components/MobileObjectActionsBar.jsx'),
    'utf8'
  );
  const barCss = fs.readFileSync(
    path.join(rootDir, 'src/pages/EditImagePage/components/MobileObjectActionsBar.module.css'),
    'utf8'
  );
  const pageJsx = fs.readFileSync(
    path.join(rootDir, 'src/pages/EditImagePage/EditImagePage.jsx'),
    'utf8'
  );

  assert.ok(barJsx.includes('data-testid="mobile-object-more-menu"'));
  assert.ok(barJsx.includes('data-testid="mobile-rename-layer-modal"'));
  assert.ok(barJsx.includes('data-testid="mobile-rename-layer-input"'));
  assert.ok(barJsx.includes('data-testid="mobile-rename-layer-save"'));
  assert.ok(barJsx.includes("document.addEventListener('pointerdown', handleOutside, true)"));

  for (const id of ['rename', 'group', 'ungroup', 'bring-to-front', 'send-to-back', 'copy-style', 'paste-style']) {
    assert.ok(barJsx.includes(`id: '${id}'`), `Missing More menu action ${id}`);
  }

  assert.ok(barCss.includes('.moreMenuPopup'));
  assert.ok(barCss.includes('bottom: calc(100% + 8px);'));

  assert.ok(pageJsx.includes('onRenameLayer={handleRenameLayer}'));
  assert.ok(pageJsx.includes('onGroupLayers={handleGroupSelectedLayers}'));
  assert.ok(pageJsx.includes('onUngroupLayers={handleUngroupSelected}'));
  assert.ok(pageJsx.includes('onBringToFront={handleBringToFront}'));
  assert.ok(pageJsx.includes('onSendToBack={handleSendToBack}'));
  assert.ok(pageJsx.includes('onCopyStyle={handleCopyLayerStyle}'));
  assert.ok(pageJsx.includes('onPasteStyle={handlePasteLayerStyle}'));
});

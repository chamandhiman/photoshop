import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { duplicateLayerHierarchy } from '../src/pages/EditImagePage/utils/documentManager.js';
import { generateDuplicateLayerName } from '../src/pages/EditImagePage/utils/shapeGeometry.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('duplicateLayerHierarchy duplicates uploaded, pasted, raster, shape, and text layers independently above original', () => {
  const baseLayers = [
    { id: 'bg', name: 'Background', type: 'image', isBackground: true, x: 0, y: 0, width: 800, height: 600 },
    {
      id: 'img_upload',
      name: 'Uploaded Photo',
      type: 'image',
      x: 40,
      y: 50,
      width: 300,
      height: 200,
      rotation: 15,
      opacity: 85,
      blendMode: 'multiply',
      dataUrl: 'data:image/png;base64,AAA',
    },
    {
      id: 'img_paste',
      name: 'Pasted Image',
      type: 'image',
      x: 80,
      y: 90,
      width: 150,
      height: 150,
      dataUrl: 'data:image/png;base64,BBB',
    },
    {
      id: 'raster_1',
      name: 'Brush Layer',
      type: 'raster',
      x: 10,
      y: 20,
      width: 400,
      height: 400,
      opacity: 90,
    },
    {
      id: 'shape_rect',
      name: 'Rectangle 1',
      type: 'shape',
      shapeType: 'rect',
      x: 120,
      y: 140,
      width: 180,
      height: 110,
      fill: '#7c3aed',
      stroke: '#ffffff',
      strokeWidth: 2,
      points: [{ x: 0, y: 0 }, { x: 180, y: 110 }],
    },
    {
      id: 'text_1',
      name: 'Headline',
      type: 'text',
      text: 'Hello Studio',
      fontSize: 48,
      fontFamily: 'Poppins',
      x: 60,
      y: 220,
      width: 280,
      height: 72,
      runs: [{ text: 'Hello Studio', fontSize: 48 }],
    },
  ];

  for (const targetId of ['img_upload', 'img_paste', 'raster_1', 'shape_rect', 'text_1']) {
    const origIdx = baseLayers.findIndex((l) => l.id === targetId);
    const orig = baseLayers[origIdx];
    const res = duplicateLayerHierarchy(baseLayers, targetId, {
      offsetX: 24,
      offsetY: 24,
      generateName: generateDuplicateLayerName,
    });

    assert.ok(res, `Expected duplicate result for ${targetId}`);
    assert.equal(res.nextLayers.length, baseLayers.length + 1);
    assert.equal(res.nextLayers[origIdx].id, targetId);

    const dup = res.nextLayers[origIdx + 1];
    assert.equal(dup.id, res.duplicatedTopId);
    assert.notEqual(dup.id, orig.id);
    assert.equal(dup.type, orig.type);
    assert.equal(dup.x, (orig.x || 0) + 24);
    assert.equal(dup.y, (orig.y || 0) + 24);
    assert.equal(dup.width, orig.width);
    assert.equal(dup.height, orig.height);
    assert.equal(dup.rotation, orig.rotation);
    assert.equal(dup.opacity, orig.opacity);
    assert.equal(dup.blendMode, orig.blendMode);
    assert.equal(dup.isBackground, false);
  }

  // Verify deep-clone independence on shape points and text runs
  const shapeDup = duplicateLayerHierarchy(baseLayers, 'shape_rect', { generateName: generateDuplicateLayerName });
  const clonedShape = shapeDup.nextLayers.find((l) => l.id === shapeDup.duplicatedTopId);
  clonedShape.points[0].x = 999;
  assert.equal(baseLayers[4].points[0].x, 0);

  const textDup = duplicateLayerHierarchy(baseLayers, 'text_1', { generateName: generateDuplicateLayerName });
  const clonedText = textDup.nextLayers.find((l) => l.id === textDup.duplicatedTopId);
  clonedText.runs[0].text = 'Modified';
  assert.equal(baseLayers[5].runs[0].text, 'Hello Studio');
});

test('duplicateLayerHierarchy duplicates a group with nested children, remaps IDs, and inserts above original group', () => {
  const layers = [
    { id: 'bg', name: 'Background', type: 'image', isBackground: true, x: 0, y: 0, width: 800, height: 600 },
    { id: 'child_img', name: 'Card Photo', type: 'image', parentId: 'grp_1', groupId: 'grp_1', x: 50, y: 60, width: 200, height: 150 },
    { id: 'sub_child_txt', name: 'Badge', type: 'text', parentId: 'grp_sub', groupId: 'grp_sub', x: 70, y: 80, width: 100, height: 30 },
    { id: 'grp_sub', name: 'Inner Group', type: 'group', isGroup: true, parentId: 'grp_1', groupId: 'grp_1', x: 40, y: 50, width: 220, height: 170 },
    { id: 'grp_1', name: 'Card Group', type: 'group', isGroup: true, parentId: null, x: 40, y: 50, width: 240, height: 200, hidden: false, locked: false },
    { id: 'top_rect', name: 'Overlay', type: 'shape', x: 0, y: 0, width: 100, height: 100 },
  ];

  const res = duplicateLayerHierarchy(layers, 'grp_1', {
    offsetX: 24,
    offsetY: 24,
    generateName: generateDuplicateLayerName,
  });

  assert.ok(res);
  assert.equal(res.nextLayers.length, layers.length + 4);
  assert.equal(res.duplicatedIds.length, 4);

  // Original group stays at index 4; duplicated children + group header are inserted at indices 5..8, before top_rect (index 9)
  assert.equal(res.nextLayers[4].id, 'grp_1');
  assert.equal(res.nextLayers[8].id, res.duplicatedTopId);
  assert.equal(res.nextLayers[9].id, 'top_rect');

  const dupGroup = res.nextLayers[8];
  const dupSubGroup = res.nextLayers[7];
  const dupSubChild = res.nextLayers[6];
  const dupChildImg = res.nextLayers[5];

  assert.notEqual(dupGroup.id, 'grp_1');
  assert.notEqual(dupSubGroup.id, 'grp_sub');
  assert.notEqual(dupSubChild.id, 'sub_child_txt');
  assert.notEqual(dupChildImg.id, 'child_img');

  assert.equal(dupChildImg.parentId, dupGroup.id);
  assert.equal(dupSubGroup.parentId, dupGroup.id);
  assert.equal(dupSubChild.parentId, dupSubGroup.id);
  assert.equal(dupGroup.parentId, null);

  assert.equal(dupGroup.x, 64);
  assert.equal(dupGroup.y, 74);
  assert.equal(dupChildImg.x, 74);
  assert.equal(dupChildImg.y, 84);
});

test('MobileObjectActionsBar and EditImagePage wire Duplicate, Delete, Lock/Unlock on mobile and keep desktop unchanged', () => {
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

  assert.ok(barJsx.includes('data-testid="mobile-object-actions-bar"'));
  assert.ok(barJsx.includes('data-testid="mobile-object-duplicate"'));
  assert.ok(barJsx.includes('data-testid="mobile-object-lock"'));
  assert.ok(barJsx.includes('data-testid="mobile-object-delete"'));
  assert.ok(barJsx.includes('disabled={cannotDelete}'));

  // Hidden on desktop, compact touch-friendly floating bar on mobile (<768px)
  assert.ok(barCss.includes('display: none;'));
  assert.ok(barCss.includes('@media (max-width: 767px)'));
  assert.ok(barCss.includes('max-width: calc(100vw - 14px)'));
  assert.ok(barCss.includes('min-height: 42px'));

  // EditImagePage wires duplicateLayerHierarchy, activates move tool, pushes history, and renders MobileObjectActionsBar
  assert.ok(pageJsx.includes('duplicateLayerHierarchy('));
  assert.ok(pageJsx.includes("setActiveTool('move')"));
  assert.ok(pageJsx.includes('<MobileObjectActionsBar'));
  assert.ok(!pageJsx.includes('hasBottomSheetOpen='));
  assert.ok(!barCss.includes('aboveBottomSheet'));
  assert.ok(barCss.includes('order: 2;'));
  assert.ok(pageJsx.includes('onDuplicate={handleDuplicateLayer}'));
  assert.ok(pageJsx.includes('onCopy={handleCopyLayers}'));
  assert.ok(pageJsx.includes('onPaste={handlePasteLayers}'));
  assert.ok(pageJsx.includes('onDelete={handleDeleteLayer}'));
  assert.ok(pageJsx.includes('onToggleLock={handleToggleLockLayer}'));
  assert.ok(pageJsx.includes('Boolean(editingTextLayerId && editingTextLayerId === selectedLayer?.id)'));
});

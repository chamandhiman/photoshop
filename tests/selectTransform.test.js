import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  modifySelectionByPixels,
  transformSelectionByBox,
} from '../src/pages/EditImagePage/utils/selectionUtils.js';

test('transformSelectionByBox moves, resizes, and rotates rectangular selections', () => {
  const rectSel = { type: 'rect', x: 50, y: 60, width: 100, height: 80, feather: 2, inverted: false };
  const originBox = { x: 50, y: 60, width: 100, height: 80 };

  // Move & resize without rotation -> preserves rect type
  const movedResized = transformSelectionByBox(
    rectSel,
    originBox,
    { x: 90, y: 100, width: 150, height: 120, rotation: 0 },
    400,
    400
  );
  assert.deepEqual(movedResized, {
    type: 'rect',
    x: 90,
    y: 100,
    width: 150,
    height: 120,
    feather: 2,
    inverted: false,
  });

  // Rotate 90 degrees -> 100x80 centered at (100, 100) becomes 80x100 mask
  const rotated = transformSelectionByBox(
    rectSel,
    originBox,
    { x: 50, y: 60, width: 100, height: 80, rotation: 90 },
    400,
    400
  );
  assert.equal(rotated.type, 'mask');
  assert.equal(rotated.feather, 2);
  assert.equal(rotated.width, 80);
  assert.equal(rotated.height, 100);
  assert.ok(rotated.contourPath.length > 0);
});

test('transformSelectionByBox transforms irregular mask selections including after Expand and Contract', () => {
  const w = 160;
  const h = 160;
  const mask = new Uint8Array(w * h);
  for (let y = 40; y < 80; y++) {
    for (let x = 40; x < 80; x++) {
      if (x < 56 || y >= 64) mask[y * w + x] = 255;
    }
  }
  const baseMaskSel = {
    type: 'mask',
    mask,
    maskWidth: w,
    maskHeight: h,
    x: 40,
    y: 40,
    width: 40,
    height: 40,
    feather: 3,
  };

  // Expand by 4px, then Contract by 2px
  const expanded = modifySelectionByPixels(baseMaskSel, 4, w, h);
  const contracted = modifySelectionByPixels(expanded, -2, w, h);
  assert.ok(contracted);

  const originBox = {
    x: contracted.x,
    y: contracted.y,
    width: contracted.width,
    height: contracted.height,
  };

  // Move + scale up + rotate 45 deg
  const transformed = transformSelectionByBox(
    contracted,
    originBox,
    {
      x: originBox.x + 20,
      y: originBox.y + 15,
      width: originBox.width * 1.5,
      height: originBox.height * 1.5,
      rotation: 45,
    },
    w,
    h
  );
  assert.ok(transformed);
  assert.equal(transformed.type, 'mask');
  assert.equal(transformed.feather, 3);
  assert.ok(transformed.width > originBox.width);
  assert.ok(transformed.contourPath.length > 0);
});

test('transformSelectionByBox transforms lasso vector points cleanly', () => {
  const lassoSel = {
    type: 'lasso',
    points: [
      { x: 10, y: 10 },
      { x: 50, y: 10 },
      { x: 30, y: 50 },
    ],
    x: 10,
    y: 10,
    width: 40,
    height: 40,
    feather: 1,
  };
  const originBox = { x: 10, y: 10, width: 40, height: 40 };
  const moved = transformSelectionByBox(
    lassoSel,
    originBox,
    { x: 30, y: 20, width: 80, height: 80, rotation: 0 },
    300,
    300
  );
  assert.equal(moved.type, 'lasso');
  assert.equal(moved.points.length, 3);
  assert.deepEqual(moved.points[0], { x: 30, y: 20 });
  assert.deepEqual(moved.points[1], { x: 110, y: 20 });
  assert.deepEqual(moved.points[2], { x: 70, y: 100 });
});

test('ApplicationMenuBar and EditImagePage wire Select > Transform Selection, TransformOverlay, Arrow keys, and Undo/Redo', () => {
  const menuSrc = fs.readFileSync(
    new URL('../src/pages/EditImagePage/components/ApplicationMenuBar.jsx', import.meta.url),
    'utf8'
  );
  const editSrc = fs.readFileSync(
    new URL('../src/pages/EditImagePage/EditImagePage.jsx', import.meta.url),
    'utf8'
  );

  const modifyIdx = menuSrc.indexOf('data-testid="menu-select-modify"');
  const transformIdx = menuSrc.indexOf('data-testid="menu-select-transform"');
  const maskIdx = menuSrc.indexOf('data-testid="menu-select-mask"');
  assert.ok(modifyIdx > 0 && transformIdx > modifyIdx && maskIdx > transformIdx);
  assert.ok(menuSrc.includes('<span>Transform Selection</span>'));

  assert.ok(editSrc.includes('handleStartTransformSelection'));
  assert.ok(editSrc.includes('handleUpdateSelectionTransform'));
  assert.ok(editSrc.includes('handleCommitSelectionTransform'));
  assert.ok(editSrc.includes('handleCancelSelectionTransform'));
  assert.ok(editSrc.includes('if (selectionTransformBoxRef.current)'));
  assert.ok(editSrc.includes('<TransformOverlay'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { modifySelectionByPixels } from '../src/pages/EditImagePage/utils/selectionUtils.js';

test('modifySelectionByPixels expands and contracts rectangular selections and preserves feather/inverted', () => {
  const rectSel = {
    type: 'rect',
    x: 100,
    y: 120,
    width: 200,
    height: 150,
    feather: 4,
    inverted: true,
  };

  const expanded = modifySelectionByPixels(rectSel, 15, 800, 600);
  assert.deepEqual(expanded, {
    type: 'rect',
    x: 85,
    y: 105,
    width: 230,
    height: 180,
    feather: 4,
    inverted: true,
  });

  // Clamps to document bounds
  const edgeExpanded = modifySelectionByPixels({ type: 'rect', x: 5, y: 5, width: 50, height: 50 }, 20, 800, 600);
  assert.equal(edgeExpanded.x, 0);
  assert.equal(edgeExpanded.y, 0);
  assert.equal(edgeExpanded.width, 75);
  assert.equal(edgeExpanded.height, 75);

  const contracted = modifySelectionByPixels(rectSel, -10, 800, 600);
  assert.deepEqual(contracted, {
    type: 'rect',
    x: 110,
    y: 130,
    width: 180,
    height: 130,
    feather: 4,
    inverted: true,
  });

  // Contracting past empty returns null
  assert.equal(modifySelectionByPixels(rectSel, -100, 800, 600), null);
});

test('modifySelectionByPixels expands and contracts elliptical selections while preserving type', () => {
  const ellipseSel = {
    type: 'ellipse',
    x: 50,
    y: 60,
    width: 100,
    height: 80,
    feather: 2,
  };
  const exp = modifySelectionByPixels(ellipseSel, 10, 500, 500);
  assert.equal(exp.type, 'ellipse');
  assert.equal(exp.x, 40);
  assert.equal(exp.y, 50);
  assert.equal(exp.width, 120);
  assert.equal(exp.height, 100);
  assert.equal(exp.feather, 2);

  const con = modifySelectionByPixels(ellipseSel, -10, 500, 500);
  assert.equal(con.type, 'ellipse');
  assert.equal(con.x, 60);
  assert.equal(con.y, 70);
  assert.equal(con.width, 80);
  assert.equal(con.height, 60);
});

test('modifySelectionByPixels expands and contracts irregular mask selections via Euclidean distance transform', () => {
  const w = 80;
  const h = 80;
  const mask = new Uint8Array(w * h);
  // Create an L-shaped irregular selection inside [20..50] x [20..50]
  for (let y = 20; y < 50; y++) {
    for (let x = 20; x < 50; x++) {
      if (x < 32 || y >= 38) {
        mask[y * w + x] = 255;
      }
    }
  }
  const irregularSel = {
    type: 'mask',
    mask,
    maskWidth: w,
    maskHeight: h,
    x: 20,
    y: 20,
    width: 30,
    height: 30,
    feather: 3,
    inverted: false,
  };

  // Expand by 4px
  const expanded = modifySelectionByPixels(irregularSel, 4, w, h);
  assert.ok(expanded);
  assert.equal(expanded.type, 'mask');
  assert.equal(expanded.feather, 3);
  assert.equal(expanded.x, 16);
  assert.equal(expanded.y, 16);
  assert.equal(expanded.width, 38);
  assert.equal(expanded.height, 38);
  assert.ok(expanded.contourPath.length > 0);
  // Pixel 4px outside left edge should now be selected
  assert.equal(expanded.mask[25 * w + 16], 255);

  // Contract by 3px
  const contracted = modifySelectionByPixels(irregularSel, -3, w, h);
  assert.ok(contracted);
  assert.equal(contracted.type, 'mask');
  assert.equal(contracted.feather, 3);
  // Outer edge pixel (20, 25) should now be unselected, inner pixel (26, 25) still selected
  assert.equal(contracted.mask[25 * w + 20], 0);
  assert.equal(contracted.mask[25 * w + 26], 255);

  // Over-contracting collapses selection to null
  assert.equal(modifySelectionByPixels(irregularSel, -20, w, h), null);
});

test('Select > Modify submenu contains ONLY Expand... and Contract..., disables without selection, and supports Undo/Redo', () => {
  const menuSrc = fs.readFileSync(
    new URL('../src/pages/EditImagePage/components/ApplicationMenuBar.jsx', import.meta.url),
    'utf8'
  );
  const editSrc = fs.readFileSync(
    new URL('../src/pages/EditImagePage/EditImagePage.jsx', import.meta.url),
    'utf8'
  );

  // Submenu exists, renders via portal outside parent overflow clipping, flips when near right edge,
  // and contains ONLY Expand... and Contract...
  const submenuStart = menuSrc.indexOf('data-testid="submenu-select-modify"');
  const submenuEnd = menuSrc.indexOf('</div>', menuSrc.indexOf('menu-select-modify-contract'));
  const submenuBlock = menuSrc.slice(submenuStart, submenuEnd);
  assert.ok(submenuBlock.includes('Expand...'));
  assert.ok(submenuBlock.includes('Contract...'));
  assert.equal(submenuBlock.includes('Border'), false);
  assert.equal(submenuBlock.includes('Smooth'), false);
  assert.equal(submenuBlock.includes('Feather'), false);
  assert.equal(submenuBlock.includes('Grow'), false);
  assert.equal(submenuBlock.includes('Similar'), false);
  assert.ok(menuSrc.includes('createPortal(flyoutEl, document.body)'));
  assert.ok(menuSrc.includes('const fitsRight = rect.right + flyoutW <= vw - 8;'));
  assert.ok(menuSrc.includes('scheduleCloseModifySubmenu'));

  assert.ok(menuSrc.includes('disabled={!hasImage || !activeSelection}'));
  assert.ok(menuSrc.includes('data-testid="select-modify-dialog"'));
  assert.ok(menuSrc.includes('Please enter a valid positive number of pixels'));

  // Undo/Redo selection snapshot wiring
  assert.ok(editSrc.includes('handleModifySelection'));
  assert.ok(editSrc.includes('hasSelectionSnapshot'));
  assert.ok(editSrc.includes('selectionSnapshot'));
});

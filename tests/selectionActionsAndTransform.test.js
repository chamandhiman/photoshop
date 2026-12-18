import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeResizedBounds } from '../src/pages/EditImagePage/utils/layerTransformUtils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const editDir = path.resolve(__dirname, '../src/pages/EditImagePage');

test('Image layer corner handle resize locks 800x600 aspect ratio by default and anchors opposite corner', () => {
  // Dragging SE inward by -400px horizontally on 800x600 -> width 400, height must become 300
  const se = computeResizedBounds({
    tw0: 800,
    th0: 600,
    localDx: -400,
    localDy: -350,
    handleType: 'se',
    layerType: 'image',
  });
  assert.equal(se.L, 0);
  assert.equal(se.T, 0);
  assert.equal(Math.round(se.R - se.L), 400);
  assert.equal(Math.round(se.B - se.T), 300);

  // Dragging NW inward keeps SE corner anchored at (800, 600)
  const nw = computeResizedBounds({
    tw0: 800,
    th0: 600,
    localDx: 400,
    localDy: 350,
    handleType: 'nw',
    layerType: 'image',
  });
  assert.equal(nw.R, 800);
  assert.equal(nw.B, 600);
  assert.equal(Math.round(nw.R - nw.L), 400);
  assert.equal(Math.round(nw.B - nw.T), 300);
});

test('Locked image layer side handles scale proportionally so image never stretches', () => {
  const east = computeResizedBounds({
    tw0: 800,
    th0: 600,
    localDx: -400,
    localDy: 0,
    handleType: 'e',
    layerType: 'image',
  });
  assert.equal(Math.round(east.R - east.L), 400);
  assert.equal(Math.round(east.B - east.T), 300);

  // When explicitly unlocked, side handles can adjust a single axis
  const unlockedEast = computeResizedBounds({
    tw0: 800,
    th0: 600,
    localDx: -400,
    localDy: 0,
    handleType: 'e',
    layerType: 'image',
    lockAspect: false,
  });
  assert.equal(Math.round(unlockedEast.R - unlockedEast.L), 400);
  assert.equal(Math.round(unlockedEast.B - unlockedEast.T), 600);
});

test('Shape layer corner handles resize proportionally while middle handles resize single axis only', () => {
  // Corner handle on 200x100 rectangle preserves 2:1 ratio
  const corner = computeResizedBounds({
    tw0: 200,
    th0: 100,
    localDx: 100,
    localDy: 20,
    handleType: 'se',
    layerType: 'shape',
  });
  assert.equal(corner.L, 0);
  assert.equal(corner.T, 0);
  assert.equal(Math.round(corner.R - corner.L), 300);
  assert.equal(Math.round(corner.B - corner.T), 150);

  // Right middle handle changes width only
  const rightMid = computeResizedBounds({
    tw0: 200,
    th0: 100,
    localDx: 80,
    localDy: 50,
    handleType: 'e',
    layerType: 'shape',
  });
  assert.equal(rightMid.T, 0);
  assert.equal(rightMid.B, 100);
  assert.equal(rightMid.R - rightMid.L, 280);

  // Bottom middle handle changes height only
  const bottomMid = computeResizedBounds({
    tw0: 200,
    th0: 100,
    localDx: 50,
    localDy: 60,
    handleType: 's',
    layerType: 'shape',
  });
  assert.equal(bottomMid.L, 0);
  assert.equal(bottomMid.R, 200);
  assert.equal(bottomMid.B - bottomMid.T, 160);

  // Circle 120x120 corner resize stays 1:1
  const circleCorner = computeResizedBounds({
    tw0: 120,
    th0: 120,
    localDx: 60,
    localDy: 10,
    handleType: 'ne',
    layerType: 'shape',
  });
  assert.equal(Math.round(circleCorner.R - circleCorner.L), Math.round(circleCorner.B - circleCorner.T));
});

test('SelectionActionsBar provides Erase, Cut, Copy, Paste, Deselect and EditImagePage enforces raster/lock guards', () => {
  const barJsx = fs.readFileSync(path.join(editDir, 'components/SelectionActionsBar.jsx'), 'utf8');
  const barCss = fs.readFileSync(path.join(editDir, 'components/SelectionActionsBar.module.css'), 'utf8');
  const pageJsx = fs.readFileSync(path.join(editDir, 'EditImagePage.jsx'), 'utf8');
  const propsJsx = fs.readFileSync(path.join(editDir, 'components/PropertiesPanel.jsx'), 'utf8');

  assert.ok(barJsx.includes('data-testid="selection-actions-bar"'));
  assert.ok(barJsx.includes('data-testid="selection-action-erase"'));
  assert.ok(barJsx.includes('data-testid="selection-action-cut"'));
  assert.ok(barJsx.includes('data-testid="selection-action-copy"'));
  assert.ok(barJsx.includes('data-testid="selection-action-paste"'));
  assert.ok(barJsx.includes('data-testid="selection-action-deselect"'));
  assert.ok(barCss.includes('@media (max-width: 767px)'));
  assert.ok(barCss.includes('.actionBtnPaste'));
  assert.ok(pageJsx.includes('<SelectionActionsBar'));
  assert.ok(pageJsx.includes('resolveRasterSelectionTarget'));
  assert.ok(pageJsx.includes('computeResizedBounds'));
  assert.ok(propsJsx.includes('data-testid="image-lock-aspect-btn"'));
  assert.ok(propsJsx.includes('selectedLayer.lockAspect !== false'));
});

test('Old mobile bottom selection modes are removed, Paste depends on clipboard/Cut state, and tapping outside clears selection', () => {
  const mobileJsx = fs.readFileSync(path.join(editDir, 'components/MobileEditorPanel.jsx'), 'utf8');
  const barJsx = fs.readFileSync(path.join(editDir, 'components/SelectionActionsBar.jsx'), 'utf8');
  const pageJsx = fs.readFileSync(path.join(editDir, 'EditImagePage.jsx'), 'utf8');

  // Old mobile bottom selection modes (New, Add, Subtract, Intersect, Invert, Deselect) removed from MobileEditorPanel
  assert.ok(!mobileJsx.includes('mobile-selection-mode-bar'));
  assert.ok(!mobileJsx.includes("['new', 'add', 'subtract']"));
  assert.ok(!mobileJsx.includes("['new', 'add', 'subtract', 'intersect']"));

  // SelectionActionsBar hides when no selection and no standalone Paste; shows Paste only when hasClipboardContent
  assert.ok(barJsx.includes('hasClipboardContent = false'));
  assert.ok(barJsx.includes('showStandalonePaste = false'));
  assert.ok(barJsx.includes('(!hasSel && !showPaste)'));
  assert.ok(barJsx.includes('{showPaste && ('));

  // EditImagePage tracks clipboard/standalone Paste, clears on tap outside, and auto-selects uploaded/pasted images
  assert.ok(pageJsx.includes('const [hasClipboardContent, setHasClipboardContent] = useState(false);'));
  assert.ok(pageJsx.includes('const [showStandalonePaste, setShowStandalonePaste] = useState(false);'));
  assert.ok(pageJsx.includes('showStandalonePaste={showStandalonePaste}'));
  assert.ok(pageJsx.includes('onDeselect={handleDeselect}'));
  assert.ok(pageJsx.includes("setActiveTool('move');"));
});

test('Shape Transform Free unlocks corner aspect constraint while default restores proportional corners and touch draws 1:1', () => {
  const mobileJsx = fs.readFileSync(path.join(editDir, 'components/MobileEditorPanel.jsx'), 'utf8');
  const propsJsx = fs.readFileSync(path.join(editDir, 'components/PropertiesPanel.jsx'), 'utf8');
  const pageJsx = fs.readFileSync(path.join(editDir, 'EditImagePage.jsx'), 'utf8');

  // Transform Free enabled on 110x120 shape allows independent corner resize
  const free = computeResizedBounds({
    tw0: 110,
    th0: 120,
    localDx: 40,
    localDy: 100,
    handleType: 'se',
    layerType: 'shape',
    freeTransform: true,
  });
  assert.equal(Math.round(free.R - free.L), 150);
  assert.equal(Math.round(free.B - free.T), 220);

  // Transform Free disabled restores proportional corner scaling (110x120 -> 220x240)
  const locked = computeResizedBounds({
    tw0: 110,
    th0: 120,
    localDx: 110,
    localDy: 10,
    handleType: 'se',
    layerType: 'shape',
    freeTransform: false,
  });
  assert.equal(Math.round(locked.R - locked.L), 220);
  assert.equal(Math.round(locked.B - locked.T), 240);

  // Touch 1:1 drawing & UI controls exist
  assert.ok(pageJsx.includes("e.pointerType === 'touch'"));
  assert.ok(pageJsx.includes('freeTransform: Boolean(startLayer.freeTransform)'));
  assert.ok(mobileJsx.includes('data-testid="mobile-shape-panel"'));
  assert.ok(mobileJsx.includes('data-testid="mobile-shape-width-input"'));
  assert.ok(mobileJsx.includes('data-testid="mobile-shape-height-input"'));
  assert.ok(mobileJsx.includes('data-testid="mobile-shape-lock-aspect-btn"'));
  assert.ok(mobileJsx.includes('data-testid="mobile-shape-transform-free-btn"'));
  assert.ok(mobileJsx.includes('data-testid={`mobile-shape-tab-${t.id}`}'));
  assert.ok(mobileJsx.includes("{ id: 'properties', label: 'Properties' }"));
  assert.ok(mobileJsx.includes("{ id: 'transform', label: 'Transform' }"));
  assert.ok(mobileJsx.includes("{ id: 'style', label: 'Style' }"));
  assert.ok(propsJsx.includes('data-testid="shape-transform-free-btn"'));
});

test('Mobile Rotation Slider Mode (-180 to +180) replaces small rotation handle for shapes and images', () => {
  const mobileJsx = fs.readFileSync(path.join(editDir, 'components/MobileEditorPanel.jsx'), 'utf8');
  const pageJsx = fs.readFileSync(path.join(editDir, 'EditImagePage.jsx'), 'utf8');

  assert.ok(pageJsx.includes('const enterMobileShapeRotationMode = useCallback'));
  assert.ok(pageJsx.includes("['shape', 'image', 'text', 'blank'].includes(l.type)"));
  assert.ok(pageJsx.includes('const commitMobileShapeRotation = useCallback'));
  assert.ok(pageJsx.includes('const cancelMobileShapeRotation = useCallback'));
  assert.ok(!pageJsx.includes('data-testid="mobile-shape-rotate-handle"'));
  assert.ok(pageJsx.includes('data-testid="mobile-shape-rotate-center"'));
  assert.ok(pageJsx.includes('data-testid="mobile-shape-rotate-angle-badge"'));

  assert.ok(mobileJsx.includes('data-testid="mobile-shape-enter-rotate-btn"'));
  assert.ok(mobileJsx.includes('data-testid="mobile-image-enter-rotate-btn"'));
  assert.ok(mobileJsx.includes('data-testid="mobile-shape-rotation-controls"'));
  assert.ok(mobileJsx.includes('data-testid="mobile-rotate-slider"'));
  assert.ok(mobileJsx.includes('min={-180}'));
  assert.ok(mobileJsx.includes('max={180}'));
  assert.ok(mobileJsx.includes('data-testid="mobile-rotate-angle-input"'));
  assert.ok(mobileJsx.includes('data-testid="mobile-rotate-left-90"'));
  assert.ok(mobileJsx.includes('data-testid="mobile-rotate-right-90"'));
  assert.ok(mobileJsx.includes('data-testid="mobile-rotate-reset"'));
  assert.ok(mobileJsx.includes('data-testid="mobile-rotate-done-btn"'));
  assert.ok(mobileJsx.includes('data-testid="mobile-rotate-cancel-btn"'));
});

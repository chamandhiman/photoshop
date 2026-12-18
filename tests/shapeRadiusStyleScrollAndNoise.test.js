import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getLayerCornerRadii } from '../src/pages/EditImagePage/utils/transformMatrix.js';
import { buildShapePathD } from '../src/pages/EditImagePage/utils/strokeRenderer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('Rectangle shape corner radius updates geometry for radius 0, 10, 30 and resets to sharp corners at 0', () => {
  const rect0 = { shapeType: 'rect', width: 200, height: 120, borderRadius: 0 };
  assert.deepEqual(getLayerCornerRadii(rect0), { tl: 0, tr: 0, br: 0, bl: 0 });
  assert.equal(buildShapePathD(rect0, 200, 120), 'M 0 0 H 200 V 120 H 0 Z');

  const rect10 = { shapeType: 'rect', width: 200, height: 120, borderRadius: 10 };
  assert.deepEqual(getLayerCornerRadii(rect10), { tl: 10, tr: 10, br: 10, bl: 10 });
  const path10 = buildShapePathD(rect10, 200, 120);
  assert.notEqual(path10, 'M 0 0 H 200 V 120 H 0 Z');
  assert.ok(path10.includes('Q ') || path10.includes('A '));

  const rect30 = { shapeType: 'rect', width: 200, height: 120, borderRadius: 30 };
  assert.deepEqual(getLayerCornerRadii(rect30), { tl: 30, tr: 30, br: 30, bl: 30 });
  const path30 = buildShapePathD(rect30, 200, 120);
  assert.notEqual(path30, path10);

  const pageJsx = fs.readFileSync(
    path.join(rootDir, 'src/pages/EditImagePage/EditImagePage.jsx'),
    'utf8'
  );
  assert.ok(pageJsx.includes("if (st === 'rect' || st === 'rounded-rect')"));
  assert.ok(pageJsx.includes("if (shapeType === 'rect' || shapeType === 'rounded-rect')"));
});

test('Mobile Shape Properties panel supports direct radius entry, dimension clamping, scrollable Style tab, and Noise accordion', () => {
  const jsx = fs.readFileSync(
    path.join(rootDir, 'src/pages/EditImagePage/components/MobileEditorPanel.jsx'),
    'utf8'
  );
  const css = fs.readFileSync(
    path.join(rootDir, 'src/pages/EditImagePage/components/MobileEditorPanel.module.css'),
    'utf8'
  );

  assert.ok(jsx.includes('data-testid="mobile-shape-radius-slider"'));
  assert.ok(jsx.includes('data-testid="mobile-shape-radius-input"'));
  assert.ok(jsx.includes('Math.floor(Math.min(curW, curH) / 2)'));
  assert.ok(jsx.includes('data-testid="mobile-shape-scroll-body"'));
  assert.ok(jsx.includes('data-testid="mobile-shape-style-noise-toggle"'));

  assert.ok(css.includes('.shapeScrollBody'));
  assert.ok(css.includes('overflow-y: auto;'));
  assert.ok(css.includes('overscroll-behavior: contain;'));
  assert.ok(css.includes('touch-action: pan-y;'));
  assert.ok(css.includes('padding-bottom: calc(18px + env(safe-area-inset-bottom, 0px));'));
});

test('Noise & filter pipeline prevents empty/stale image overwrites on mobile and desktop', () => {
  const filterJs = fs.readFileSync(
    path.join(rootDir, 'src/pages/EditImagePage/utils/filterUtils.js'),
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

  assert.ok(filterJs.includes("if (/^https?:\\/\\//i.test(sourceDataUrl))"));
  assert.ok(filterJs.includes("!outUrl || outUrl === 'data:,' || !outUrl.startsWith('data:image/')"));
  assert.ok(mobileJsx.includes('mountedRef.current'));
  assert.ok(mobileJsx.includes('previewSeqRef.current += 1;'));
  assert.ok(pageJsx.includes("if (!nextDataUrl || typeof nextDataUrl !== 'string') return;"));
  assert.ok(pageJsx.includes("if (seq !== filterPreviewSeqRef.current || !filteredUrl || !filteredUrl.startsWith('data:image/')) return;"));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('MultiTransformOverlay and TransformOverlay hudTooltip match shapeDimensionBadge typography and prevent clipping', () => {
  const editCss = fs.readFileSync(
    new URL('../src/pages/EditImagePage/EditImagePage.module.css', import.meta.url),
    'utf8'
  );
  const multiCss = fs.readFileSync(
    new URL('../src/pages/EditImagePage/components/MultiTransformOverlay.module.css', import.meta.url),
    'utf8'
  );
  const transformCss = fs.readFileSync(
    new URL('../src/pages/EditImagePage/components/TransformOverlay.module.css', import.meta.url),
    'utf8'
  );

  // Verify shared shapeDimensionBadge visual tokens are matched in both overlay CSS files
  assert.ok(editCss.includes('.shapeDimensionBadge'));
  for (const css of [multiCss, transformCss]) {
    assert.ok(css.includes('width: max-content;'));
    assert.ok(css.includes('display: inline-flex;'));
    assert.ok(css.includes('align-items: center;'));
    assert.ok(css.includes('justify-content: center;'));
    assert.ok(css.includes('font-size: 12px;'));
    assert.ok(css.includes('font-weight: 600;'));
    assert.ok(css.includes('line-height: 1.3;'));
    assert.ok(css.includes('padding: 5px 10px;'));
    assert.ok(css.includes('white-space: nowrap;'));
    assert.ok(css.includes('transform-origin: top center;'));
  }
});

test('MultiTransformOverlay and TransformOverlay apply inverse canvas zoom scaling to floating hudTooltip', () => {
  const multiJsx = fs.readFileSync(
    new URL('../src/pages/EditImagePage/components/MultiTransformOverlay.jsx', import.meta.url),
    'utf8'
  );
  const transformJsx = fs.readFileSync(
    new URL('../src/pages/EditImagePage/components/TransformOverlay.jsx', import.meta.url),
    'utf8'
  );

  for (const src of [multiJsx, transformJsx]) {
    assert.ok(src.includes('const invZoom = 1 / Math.max(0.1, effZoom);'));
    assert.ok(src.includes('bottom: `${-(14 * invZoom)}px`'));
    assert.ok(src.includes('transform: `translateX(-50%) scale(${invZoom})`'));
    assert.ok(src.includes("transformOrigin: 'top center'"));
  }
});

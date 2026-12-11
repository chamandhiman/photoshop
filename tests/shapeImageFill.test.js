import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  DEFAULT_IMAGE_FILL,
  normalizeImageFill,
  hasShapeImageFill,
  computeImageFillDrawRect,
  renderShapeImageFillOnCanvas,
} from '../src/pages/EditImagePage/utils/shapeImageFill.js';
import {
  serializeProject,
  deserializeProject,
  extractProjectAssets,
  rehydrateProjectAssets,
} from '../src/pages/EditImagePage/utils/projectSerializer.js';

function createShape(shapeType, extra = {}) {
  return {
    id: `shape-${shapeType}`,
    name: `${shapeType} shape`,
    type: 'shape',
    shapeType,
    x: 50,
    y: 60,
    width: 300,
    height: 200,
    fillColor: '#8b5cf6',
    strokeColor: '#ffffff',
    strokeWidth: 2,
    fillType: 'image',
    imageFill: {
      ...DEFAULT_IMAGE_FILL,
      dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      naturalWidth: 800,
      naturalHeight: 400,
      fitMode: 'fill',
      offsetX: 12,
      offsetY: -8,
      scale: 1.5,
    },
    ...extra,
  };
}

test('hasShapeImageFill detects image-filled rect, circle, star, and polygon shapes', () => {
  for (const st of ['rect', 'circle', 'star', 'polygon', 'rounded-rect']) {
    const sh = createShape(st);
    assert.equal(hasShapeImageFill(sh), true);
  }
  assert.equal(hasShapeImageFill(createShape('rect', { fillType: 'solid' })), false);
  assert.equal(
    hasShapeImageFill(createShape('rect', { imageFill: { ...DEFAULT_IMAGE_FILL, dataUrl: '' } })),
    false
  );
});

test('computeImageFillDrawRect supports fill (cover), fit (contain), scale, and independent offset', () => {
  // Shape 300x200, image 800x400 (2:1)
  // Fill (cover): scaleX=0.375, scaleY=0.5 -> baseScale=0.5 -> 400x200 centered at (-50, 0)
  const fillRect = computeImageFillDrawRect(300, 200, 800, 400, {
    fitMode: 'fill',
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  });
  assert.deepEqual(fillRect, { x: -50, y: 0, width: 400, height: 200 });

  // Fit (contain): baseScale=0.375 -> 300x150 centered at (0, 25)
  const fitRect = computeImageFillDrawRect(300, 200, 800, 400, {
    fitMode: 'fit',
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  });
  assert.deepEqual(fitRect, { x: 0, y: 25, width: 300, height: 150 });

  // Repositioned & scaled
  const movedRect = computeImageFillDrawRect(300, 200, 800, 400, {
    fitMode: 'fit',
    scale: 2,
    offsetX: 20,
    offsetY: -10,
  });
  assert.deepEqual(movedRect, { x: -130, y: -60, width: 600, height: 300 });
});

test('renderShapeImageFillOnCanvas draws shape alpha mask then composites image with source-in', () => {
  const ops = [];
  const offCtx = {
    imageSmoothingEnabled: false,
    imageSmoothingQuality: 'low',
    globalCompositeOperation: 'source-over',
    save: () => ops.push(['save']),
    restore: () => ops.push(['restore']),
    drawImage: (...args) => ops.push(['drawImage', ...args]),
  };
  const origDoc = globalThis.document;
  globalThis.document = {
    createElement: () => ({ width: 0, height: 0, getContext: () => offCtx }),
  };

  try {
    const mainCtx = {
      save: () => {},
      restore: () => {},
      drawImage: (...args) => ops.push(['mainDrawImage', ...args]),
    };
    const shape = createShape('star', { starPoints: 5, innerRadius: 45, outerRadius: 100 });
    const ok = renderShapeImageFillOnCanvas({
      ctx: mainCtx,
      shape,
      imageElement: { naturalWidth: 800, naturalHeight: 400 },
      drawShapeFn: (_ctx, maskShape) => {
        ops.push(['drawShape', maskShape.shapeType, maskShape.fillColor, maskShape.strokeWidth]);
      },
      x: 12,
      y: 12,
      width: 300,
      height: 200,
    });

    assert.equal(ok, true);
    assert.ok(ops.some((o) => o[0] === 'drawShape' && o[1] === 'star' && o[2] === '#000000' && o[3] === 0));
    assert.equal(offCtx.globalCompositeOperation, 'source-in');
    assert.ok(ops.some((o) => o[0] === 'mainDrawImage'));
  } finally {
    globalThis.document = origDoc;
  }
});

test('projectSerializer and asset extraction preserve shape imageFill across save and reopen', () => {
  const bigBase64 = 'A'.repeat(4096);
  const starShape = createShape('star', {
    starPoints: 6,
    imageFill: {
      ...DEFAULT_IMAGE_FILL,
      dataUrl: `data:image/png;base64,${bigBase64}`,
      naturalWidth: 800,
      naturalHeight: 400,
      fitMode: 'fill',
      offsetX: 12,
      offsetY: -8,
      scale: 1.5,
    },
  });
  const doc = {
    id: 'doc-shape-img',
    name: 'Shape Image Fill',
    width: 1000,
    height: 800,
    layers: [starShape],
  };

  const serialized = serializeProject(doc);
  const { assets, projectData } = extractProjectAssets(serialized);
  assert.equal(assets.length, 1);
  assert.notEqual(projectData.layers[0].imageFill.dataUrl, starShape.imageFill.dataUrl);

  const assetMap = Object.fromEntries(assets.map((a) => [a.assetId, starShape.imageFill.dataUrl]));
  const rehydrated = rehydrateProjectAssets(projectData, assetMap);
  const restored = deserializeProject(rehydrated);

  const restoredShape = restored.layers[0];
  assert.equal(restoredShape.fillType, 'image');
  assert.equal(restoredShape.shapeType, 'star');
  assert.equal(restoredShape.starPoints, 6);
  assert.deepEqual(normalizeImageFill(restoredShape.imageFill), starShape.imageFill);
});

test('PropertiesPanel and EditImagePage wire image fill UI, Adjust Image, and export compositing', () => {
  const propsSrc = fs.readFileSync(
    new URL('../src/pages/EditImagePage/components/PropertiesPanel.jsx', import.meta.url),
    'utf8'
  );
  const editSrc = fs.readFileSync(
    new URL('../src/pages/EditImagePage/EditImagePage.jsx', import.meta.url),
    'utf8'
  );

  assert.ok(propsSrc.includes('prop-shape-fill-mode-${opt.id}'));
  assert.ok(propsSrc.includes("id: 'solid', label: 'Solid Color'"));
  assert.ok(propsSrc.includes("id: 'gradient', label: 'Gradient'"));
  assert.ok(propsSrc.includes("id: 'image', label: 'Image'"));
  assert.ok(propsSrc.includes('prop-shape-image-replace-btn'));
  assert.ok(propsSrc.includes('prop-shape-image-fit-btn'));
  assert.ok(propsSrc.includes('prop-shape-image-fill-btn'));
  assert.ok(propsSrc.includes('prop-shape-image-adjust-btn'));
  assert.ok(propsSrc.includes('prop-shape-image-reset-btn'));

  assert.ok(editSrc.includes('ShapeImageFillCanvas'));
  assert.ok(editSrc.includes('renderShapeImageFillOnCanvas'));
  assert.ok(editSrc.includes('Adjust Shape Image'));
});

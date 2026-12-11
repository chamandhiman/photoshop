import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findTextClipTargetLayer,
  toggleTextClippingMaskOnLayers,
  getTextClipTarget,
  isTargetOfTextClip,
  renderTextClippedLocalCanvas,
  compositeTextClippedPairOnDocument,
} from '../src/pages/EditImagePage/utils/textClippingMask.js';
import { serializeProject, deserializeProject } from '../src/pages/EditImagePage/utils/projectSerializer.js';
import { getLayerWorldAABB } from '../src/pages/EditImagePage/utils/layerBounds.js';

function createBaseLayers() {
  return [
    { id: 'background', name: 'Background', type: 'image', isBackground: true, x: 0, y: 0, width: 1000, height: 800, opacity: 100 },
    { id: 'img-1', name: 'Photo', type: 'image', dataUrl: 'data:image/png;base64,AAAA', x: 100, y: 100, width: 600, height: 400, opacity: 100 },
    { id: 'txt-1', name: 'HELLO', type: 'text', text: 'HELLO', fontSize: 120, x: 150, y: 180, width: 400, height: 150, opacity: 100 },
  ];
}

test('toggleTextClippingMaskOnLayers preserves Text above Image above Background order and links by ID', () => {
  const layers = createBaseLayers();
  const res = toggleTextClippingMaskOnLayers(layers, 'txt-1');
  assert.ok(res);
  assert.equal(res.isClipped, true);
  assert.equal(res.targetLayerId, 'img-1');
  assert.equal(res.actionLabel, 'Create Clipping Mask');

  // Layer order must be preserved: Background -> Image -> Text
  assert.deepEqual(
    res.nextLayers.map((l) => l.id),
    ['background', 'img-1', 'txt-1']
  );

  const imgLayer = res.nextLayers[1];
  const txtLayer = res.nextLayers[2];
  assert.equal(txtLayer.clippingMask, true);
  assert.equal(txtLayer.textClipTargetId, 'img-1');
  assert.equal(imgLayer.dataUrl, 'data:image/png;base64,AAAA');
  assert.equal(imgLayer.width, 600);
  assert.equal(txtLayer.text, 'HELLO');

  // Release clipping mask
  const rel = toggleTextClippingMaskOnLayers(res.nextLayers, 'txt-1');
  assert.ok(rel);
  assert.equal(rel.isClipped, false);
  assert.equal(rel.actionLabel, 'Release Clipping Mask');
  assert.equal(rel.nextLayers[2].clippingMask, false);
  assert.equal(rel.nextLayers[2].textClipTargetId, undefined);
});

test('ID-linked text clipping relationship survives layer reordering', () => {
  const layers = createBaseLayers();
  const res = toggleTextClippingMaskOnLayers(layers, 'txt-1');
  // Insert another layer between img-1 and txt-1
  const reordered = [
    res.nextLayers[0],
    res.nextLayers[1],
    { id: 'shape-mid', name: 'Mid Shape', type: 'shape', x: 0, y: 0, width: 50, height: 50 },
    res.nextLayers[2],
  ];

  const txt = reordered[3];
  const img = reordered[1];
  assert.equal(getTextClipTarget(txt, reordered)?.id, 'img-1');
  assert.equal(isTargetOfTextClip(img, reordered), true);
  assert.equal(isTargetOfTextClip(reordered[2], reordered), false);
});

test('findTextClipTargetLayer prefers non-background image over background', () => {
  const layers = createBaseLayers();
  assert.equal(findTextClipTargetLayer(layers, 2)?.id, 'img-1');

  const bgOnly = [layers[0], layers[2]];
  assert.equal(findTextClipTargetLayer(bgOnly, 1)?.id, 'background');
});

test('projectSerializer round-trip preserves textClipTargetId and clippingMask', () => {
  const layers = toggleTextClippingMaskOnLayers(createBaseLayers(), 'txt-1').nextLayers;
  const doc = {
    id: 'doc-1',
    name: 'Clip Test',
    width: 1000,
    height: 800,
    layers,
  };
  const serialized = serializeProject(doc);
  const restored = deserializeProject(serialized);
  const restoredText = restored.layers.find((l) => l.id === 'txt-1');
  assert.equal(restoredText.clippingMask, true);
  assert.equal(restoredText.textClipTargetId, 'img-1');
  assert.deepEqual(
    restored.layers.map((l) => l.id),
    ['background', 'img-1', 'txt-1']
  );
});

test('getLayerWorldAABB intersects text bounds with ID-linked target image bounds', () => {
  const layers = toggleTextClippingMaskOnLayers(createBaseLayers(), 'txt-1').nextLayers;
  const txt = layers[2];
  const aabb = getLayerWorldAABB(txt, layers);
  assert.deepEqual(aabb, { minX: 150, minY: 180, maxX: 550, maxY: 330 });
});

test('renderTextClippedLocalCanvas draws text alpha mask then composites image with source-in', () => {
  const ops = [];
  const mockCtx = {
    globalCompositeOperation: 'source-over',
    globalAlpha: 1,
    clearRect: (...args) => ops.push(['clearRect', ...args]),
    save: () => ops.push(['save']),
    restore: () => ops.push(['restore']),
    translate: (...args) => ops.push(['translate', ...args]),
    rotate: (...args) => ops.push(['rotate', ...args]),
    drawImage: (...args) => ops.push(['drawImage', ...args]),
  };

  const layers = toggleTextClippingMaskOnLayers(createBaseLayers(), 'txt-1').nextLayers;
  const ok = renderTextClippedLocalCanvas({
    ctx: mockCtx,
    textLayer: { ...layers[2], rotation: 15 },
    targetLayer: layers[1],
    targetImage: { naturalWidth: 600, naturalHeight: 400 },
    drawTextFn: (_ctx, maskLayer) => {
      ops.push(['drawText', maskLayer.color, maskLayer.bgColor]);
    },
    pad: 12,
    width: 400,
    height: 150,
  });

  assert.equal(ok, true);
  assert.ok(ops.some((o) => o[0] === 'drawText' && o[1] === '#000000' && o[2] === 'transparent'));
  assert.equal(mockCtx.globalCompositeOperation, 'source-in');
  assert.ok(ops.some((o) => o[0] === 'drawImage'));
});

test('compositeTextClippedPairOnDocument composites target image through text alpha with destination-in', () => {
  const createdContexts = [];
  const origDoc = globalThis.document;
  globalThis.document = {
    createElement: () => {
      const ctx = {
        imageSmoothingEnabled: false,
        imageSmoothingQuality: 'low',
        globalCompositeOperation: 'source-over',
        save: () => {},
        restore: () => {},
        drawImage: () => {},
      };
      createdContexts.push(ctx);
      return { width: 0, height: 0, getContext: () => ctx };
    },
  };

  try {
    const renderedIds = [];
    const mainCtx = {
      globalCompositeOperation: 'source-over',
      save: () => {},
      restore: () => {},
      drawImage: () => renderedIds.push('main-drawImage'),
    };
    const layers = toggleTextClippingMaskOnLayers(createBaseLayers(), 'txt-1').nextLayers;
    const ok = compositeTextClippedPairOnDocument({
      ctx: mainCtx,
      textLayer: layers[2],
      targetLayer: layers[1],
      width: 1000,
      height: 800,
      renderLayerFn: (_ctx, layer) => renderedIds.push(layer.id),
    });

    assert.equal(ok, true);
    assert.deepEqual(renderedIds, ['img-1', 'txt-1', 'main-drawImage']);
    assert.equal(createdContexts[0].globalCompositeOperation, 'destination-in');
  } finally {
    globalThis.document = origDoc;
  }
});

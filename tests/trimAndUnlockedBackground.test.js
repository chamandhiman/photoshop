import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  isProtectedBackgroundLayer,
  computeTrimRectFromImageData,
  applyCropToLayers,
} from '../src/pages/EditImagePage/utils/documentManager.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(__dirname, '..');

function makeRgbaBuffer(w, h, fill = [255, 255, 255, 255]) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = fill[0];
    data[i * 4 + 1] = fill[1];
    data[i * 4 + 2] = fill[2];
    data[i * 4 + 3] = fill[3];
  }
  return data;
}

function paintRect(data, w, rx, ry, rw, rh, rgba) {
  for (let y = ry; y < ry + rh; y++) {
    for (let x = rx; x < rx + rw; x++) {
      const idx = (y * w + x) * 4;
      data[idx] = rgba[0];
      data[idx + 1] = rgba[1];
      data[idx + 2] = rgba[2];
      data[idx + 3] = rgba[3];
    }
  }
}

test('computeTrimRectFromImageData computes exact content bounds for solid, transparent, white, and uniform canvases', () => {
  // 1. Solid white background with content at (20, 15, 40, 25)
  const solidData = makeRgbaBuffer(100, 80, [255, 255, 255, 255]);
  paintRect(solidData, 100, 20, 15, 40, 25, [0, 0, 0, 255]);
  assert.deepEqual(computeTrimRectFromImageData(solidData, 100, 80, 'transparent'), {
    x: 20,
    y: 15,
    width: 40,
    height: 25,
  });

  // 2. Transparent canvas with content at (10, 12, 30, 18)
  const transData = makeRgbaBuffer(100, 80, [0, 0, 0, 0]);
  paintRect(transData, 100, 10, 12, 30, 18, [135, 59, 250, 255]);
  assert.deepEqual(computeTrimRectFromImageData(transData, 100, 80, 'transparent'), {
    x: 10,
    y: 12,
    width: 30,
    height: 18,
  });

  // 3. White trim mode
  assert.deepEqual(computeTrimRectFromImageData(solidData, 100, 80, 'white'), {
    x: 20,
    y: 15,
    width: 40,
    height: 25,
  });

  // 4. Uniform empty canvas -> null
  const emptyData = makeRgbaBuffer(50, 50, [255, 255, 255, 255]);
  assert.equal(computeTrimRectFromImageData(emptyData, 50, 50, 'transparent'), null);
});

test('applyCropToLayers updates locked Background to cropped canvas while shifting unlocked Background and other layers', () => {
  const lockedBg = {
    id: 'background',
    name: 'Background',
    type: 'image',
    isBackground: true,
    locked: true,
    x: 0,
    y: 0,
    width: 800,
    height: 600,
    dataUrl: 'data:image/png;base64,orig',
  };
  const textLayer = { id: 'text-1', type: 'text', x: 120, y: 80, width: 200, height: 40 };
  const shapeLayer = { id: 'shape-1', type: 'shape', x: 150, y: 140, width: 100, height: 100 };

  const lockedResult = applyCropToLayers([lockedBg, textLayer, shapeLayer], {
    cropX: 100,
    cropY: 60,
    cropW: 250,
    cropH: 200,
    croppedDataUrl: 'data:image/png;base64,cropped',
  });

  assert.equal(lockedResult[0].x, 0);
  assert.equal(lockedResult[0].y, 0);
  assert.equal(lockedResult[0].width, 250);
  assert.equal(lockedResult[0].height, 200);
  assert.equal(lockedResult[0].dataUrl, 'data:image/png;base64,cropped');
  assert.equal(lockedResult[1].x, 20);
  assert.equal(lockedResult[1].y, 20);
  assert.equal(lockedResult[2].x, 50);
  assert.equal(lockedResult[2].y, 80);

  // Unlocked Background behaves like a normal image layer: shifted without resizing/distorting
  const unlockedBg = {
    ...lockedBg,
    locked: false,
    x: 10,
    y: 10,
    width: 500,
    height: 400,
  };
  const unlockedResult = applyCropToLayers([unlockedBg, textLayer], {
    cropX: 100,
    cropY: 60,
    cropW: 250,
    cropH: 200,
    croppedDataUrl: 'data:image/png;base64,cropped',
  });

  assert.equal(unlockedResult[0].x, -90);
  assert.equal(unlockedResult[0].y, -50);
  assert.equal(unlockedResult[0].width, 500);
  assert.equal(unlockedResult[0].height, 400);
  assert.equal(unlockedResult[0].dataUrl, 'data:image/png;base64,orig');
  assert.equal(unlockedResult[1].x, 20);
  assert.equal(unlockedResult[1].y, 20);
});

test('isProtectedBackgroundLayer protects locked Background and allows unlocked Background', () => {
  assert.equal(isProtectedBackgroundLayer({ id: 'background', isBackground: true, locked: true }), true);
  assert.equal(isProtectedBackgroundLayer({ id: 'background', isBackground: true, locked: false }), false);
  assert.equal(isProtectedBackgroundLayer({ id: 'image-1', type: 'image', locked: false }), false);
});

test('EditImagePage uses isProtectedBackgroundLayer for hit-testing, marquee, pointer interactions, and document-space Trim', () => {
  const src = fs.readFileSync(
    path.join(appRoot, 'src/pages/EditImagePage/EditImagePage.jsx'),
    'utf8'
  );

  // Trim uses document-space background drawing and applyCropToLayers
  assert.match(src, /const isProtectedBg = isProtectedBackgroundLayer\(bgLayer\);/);
  assert.match(src, /ctx\.drawImage\(sourceImgOrCanvas, bx - cropX, by - cropY, bw, bh\);/);
  assert.match(src, /applyCropToLayers\(layersRef\.current,/);
  assert.match(src, /const runTrimByMode = useCallback\(async \(mode, historyLabel, emptyMessage\)/);
  assert.match(src, /await renderDocumentCompositeCanvasRef\.current\(layersRef\.current \|\| \[\], opaqueBgColor\)/);

  // Hardcoded background restrictions replaced with isProtectedBackgroundLayer
  assert.doesNotMatch(src, /if \(l\.id === 'background' \|\| l\.type === 'group' \|\| l\.isGroup\) continue;/);
  assert.doesNotMatch(src, /if \(l\.id === 'background' \|\| l\.type === 'group' \|\| l\.isGroup\) return false;/);
  assert.doesNotMatch(src, /\(layer\.id === 'background' && layersRef\.current\.length > 1\)/);
  assert.doesNotMatch(src, /\(layer\.id === 'background' && layers\.length > 1\)/);
});

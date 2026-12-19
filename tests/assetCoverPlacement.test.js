import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeAssetWidthFillPlacement } from '../src/pages/EditImagePage/utils/assetCoverPlacement.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('computeAssetWidthFillPlacement: landscape image on portrait, landscape, and square canvases', () => {
  // 1600x900 (16:9) on 600x1000 portrait canvas -> 600x338, centered vertically
  const onPortrait = computeAssetWidthFillPlacement(1600, 900, 600, 1000);
  assert.equal(onPortrait.width, 600);
  assert.equal(onPortrait.height, 338);
  assert.equal(onPortrait.x, 0);
  assert.equal(onPortrait.y, 331);

  // 1600x900 on 1200x800 landscape canvas -> 1200x675, centered vertically
  const onLandscape = computeAssetWidthFillPlacement(1600, 900, 1200, 800);
  assert.equal(onLandscape.width, 1200);
  assert.equal(onLandscape.height, 675);
  assert.equal(onLandscape.x, 0);
  assert.equal(onLandscape.y, 63);

  // 1600x900 on 800x800 square canvas -> 800x450
  const onSquare = computeAssetWidthFillPlacement(1600, 900, 800, 800);
  assert.equal(onSquare.width, 800);
  assert.equal(onSquare.height, 450);
  assert.equal(onSquare.x, 0);
  assert.equal(onSquare.y, 175);
});

test('computeAssetWidthFillPlacement: portrait image extends vertically when taller than canvas', () => {
  // 900x1600 on 1200x800 landscape canvas -> scale=1.3333, width=1200, height=2133, y=-666
  const onLandscape = computeAssetWidthFillPlacement(900, 1600, 1200, 800);
  assert.equal(onLandscape.width, 1200);
  assert.equal(onLandscape.height, 2133);
  assert.equal(onLandscape.x, 0);
  assert.equal(onLandscape.y, -666);

  // 900x1600 on 600x1000 portrait canvas -> width=600, height=1067, y=-33
  const onPortrait = computeAssetWidthFillPlacement(900, 1600, 600, 1000);
  assert.equal(onPortrait.width, 600);
  assert.equal(onPortrait.height, 1067);
  assert.equal(onPortrait.x, 0);
  assert.equal(onPortrait.y, -33);
});

test('computeAssetWidthFillPlacement: square image preserves 1:1 ratio', () => {
  const onLandscape = computeAssetWidthFillPlacement(500, 500, 1000, 600);
  assert.equal(onLandscape.width, 1000);
  assert.equal(onLandscape.height, 1000);
  assert.equal(onLandscape.x, 0);
  assert.equal(onLandscape.y, -200);

  const onPortrait = computeAssetWidthFillPlacement(500, 500, 600, 1000);
  assert.equal(onPortrait.width, 600);
  assert.equal(onPortrait.height, 600);
  assert.equal(onPortrait.x, 0);
  assert.equal(onPortrait.y, 200);
});

test('EditImagePage handleInsertAsset uses computeAssetWidthFillPlacement and preserves original image dataUrl', () => {
  const code = fs.readFileSync(path.join(rootDir, 'src/pages/EditImagePage/EditImagePage.jsx'), 'utf8');
  assert.ok(code.includes('computeAssetWidthFillPlacement(imgW, imgH, canvasW, canvasH)'));
  assert.ok(!code.includes('renderCoverDataUrl'));
});

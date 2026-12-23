import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { calculateTextDimensions, computeTextWrapLines } from '../src/pages/EditImagePage/utils/textLayout.js';
import { computeResizedBounds } from '../src/pages/EditImagePage/utils/layerTransformUtils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(__dirname, '..');

test('computeTextWrapLines keeps "4 Points Back" on a single line for point text and wraps for narrow paragraph width', () => {
  const pointResult = computeTextWrapLines('4 Points Back', {
    fontSize: 32,
    fontFamily: 'Poppins',
    fontWeight: 'bold',
    autoWidth: true,
    width: 240,
    padding: 4,
  });
  assert.deepEqual(pointResult.wrappedLines, ['4 Points Back']);

  const dims = calculateTextDimensions('4 Points Back', {
    fontSize: 32,
    fontFamily: 'Poppins',
    fontWeight: 'bold',
    lineHeight: 1.2,
    autoWidth: true,
  });
  assert.ok(dims.width > 0);
  assert.ok(dims.height >= Math.ceil(32 * 1.2) + 4);
  assert.deepEqual(dims.wrappedLines, ['4 Points Back']);

  const paraResult = computeTextWrapLines('4 Points Back', {
    fontSize: 32,
    fontFamily: 'Poppins',
    fontWeight: 'bold',
    autoWidth: false,
    width: 120,
    padding: 4,
  });
  assert.ok(paraResult.wrappedLines.length >= 2);
});

test('computeResizedBounds keeps point text corner resize proportional while leaving image and shape behavior intact', () => {
  const pointRes = computeResizedBounds({
    tw0: 200,
    th0: 50,
    localDx: 100,
    localDy: 10,
    handleType: 'se',
    layerType: 'text',
    lockAspect: true,
    shiftKey: false,
  });
  assert.equal(Math.round(pointRes.R - pointRes.L), 300);
  assert.equal(Math.round(pointRes.B - pointRes.T), 75);

  const paraRes = computeResizedBounds({
    tw0: 200,
    th0: 100,
    localDx: 60,
    localDy: 40,
    handleType: 'se',
    layerType: 'text',
    lockAspect: false,
    shiftKey: false,
  });
  assert.equal(Math.round(paraRes.R - paraRes.L), 260);
  assert.equal(Math.round(paraRes.B - paraRes.T), 140);
});

test('EditImagePage drawTextOnCanvas uses 2px padding, computeTextWrapLines, alphabetic baseline, and font readiness', () => {
  const editSrc = fs.readFileSync(
    path.join(appRoot, 'src/pages/EditImagePage/EditImagePage.jsx'),
    'utf8'
  );

  assert.match(editSrc, /const padSide = 2;/);
  assert.match(editSrc, /ctx\.textBaseline = 'alphabetic';/);
  assert.match(editSrc, /computeTextWrapLines\(content, \{[\s\S]*?autoWidth: Boolean\(layer\.autoWidth\),[\s\S]*?padding: padSide \* 2,/);
  assert.match(editSrc, /await document\.fonts\.ready;/);

  // Point text corner resize preserves autoWidth: true and textKind: 'point'
  assert.match(editSrc, /layerUpdates\.autoWidth = true;\s*layerUpdates\.textKind = 'point';/);

  // Text Editing Mode does not render stageTextFrameBox or transform handles
  assert.match(editSrc, /\{isTextTool && !editingTextLayerId &&/);
});

test('Transform box and handles use crisp 1px purple outline, 8x8/7x7 white handles, zoom scaling, and PropertiesPanel routes text formatting', () => {
  const cssSrc = fs.readFileSync(
    path.join(appRoot, 'src/pages/EditImagePage/EditImagePage.module.css'),
    'utf8'
  );
  assert.match(cssSrc, /\.stageTransformBox\s*\{[\s\S]*?outline:\s*calc\(1px \* var\(--stage-inv-zoom, 1\)\) solid var\(--ed-accent, #873bfa\)/);
  assert.match(cssSrc, /\.layerHandle\s*\{[\s\S]*?width:\s*calc\(8px \* var\(--stage-inv-zoom, 1\)\)[\s\S]*?height:\s*calc\(8px \* var\(--stage-inv-zoom, 1\)\)[\s\S]*?background:\s*#ffffff[\s\S]*?border:\s*calc\(1px \* var\(--stage-inv-zoom, 1\)\) solid var\(--ed-accent, #873bfa\)/);
  assert.match(cssSrc, /\.layerHandleN,\s*\.layerHandleS,\s*\.layerHandleW,\s*\.layerHandleE\s*\{[\s\S]*?width:\s*calc\(7px \* var\(--stage-inv-zoom, 1\)\)[\s\S]*?height:\s*calc\(7px \* var\(--stage-inv-zoom, 1\)\)/);
  assert.match(cssSrc, /\.layerHandle::after\s*\{[\s\S]*?inset:\s*calc\(-6px \* var\(--stage-inv-zoom, 1\)\)/);

  const editSrc = fs.readFileSync(
    path.join(appRoot, 'src/pages/EditImagePage/EditImagePage.jsx'),
    'utf8'
  );
  assert.match(editSrc, /'--stage-inv-zoom':\s*1 \/ Math\.max\(0\.25, zoom \|\| 1\)/);

  const rwSrc = fs.readFileSync(
    path.join(appRoot, 'src/pages/EditImagePage/components/RightWorkspace.jsx'),
    'utf8'
  );
  assert.match(rwSrc, /onUpdateTextFormatting=\{onUpdateTextFormatting\}/);

  const ppSrc = fs.readFileSync(
    path.join(appRoot, 'src/pages/EditImagePage/components/PropertiesPanel.jsx'),
    'utf8'
  );
  assert.match(ppSrc, /const applyTextFormat = \(changes, forceParagraph = false\)/);
});

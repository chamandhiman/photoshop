import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stepNumericValue } from '../src/pages/EditImagePage/utils/numericInputUtils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const editDir = path.resolve(__dirname, '../src/pages/EditImagePage');

test('stepNumericValue preserves decimal precision, respects min/max, and supports Shift/Ctrl large steps', () => {
  // Line height 1.2 + 0.05 = 1.25 (no floating-point drift)
  assert.equal(stepNumericValue(1.2, 1, { min: 0.6, max: 4, step: 0.05 }), 1.25);
  assert.equal(stepNumericValue(1.25, -1, { min: 0.6, max: 4, step: 0.05 }), 1.2);

  // Shift / large step on Line Height (0.05 * 10 = 0.5)
  assert.equal(
    stepNumericValue(1.2, 1, { min: 0.6, max: 4, step: 0.05, shiftStep: 0.5, large: true }),
    1.7
  );

  // Clamps to min and max
  assert.equal(stepNumericValue(0.6, -1, { min: 0.6, max: 4, step: 0.05 }), 0.6);
  assert.equal(stepNumericValue(4, 1, { min: 0.6, max: 4, step: 0.05 }), 4);

  // Negative values (First-Line Indent, Baseline Shift)
  assert.equal(stepNumericValue(0, -1, { min: -100, max: 200, step: 2 }), -2);
  assert.equal(stepNumericValue(-2, 1, { min: -100, max: 200, step: 2, large: true }), 18);
});

test('NumericInput and useNumericPanelEnhancer are wired into Character, Paragraph, and Properties panels', () => {
  const numSrc = fs.readFileSync(path.join(editDir, 'components/NumericInput.jsx'), 'utf8');
  const utilSrc = fs.readFileSync(path.join(editDir, 'utils/numericInputUtils.js'), 'utf8');
  const fsSrc = fs.readFileSync(path.join(editDir, 'components/FontSettingsModal.jsx'), 'utf8');
  const rwSrc = fs.readFileSync(path.join(editDir, 'components/RightWorkspace.jsx'), 'utf8');

  assert.ok(numSrc.includes("el.addEventListener('wheel', handleWheel, { passive: false })"));
  assert.ok(numSrc.includes("e.key === 'ArrowUp' || e.key === 'ArrowDown'"));
  assert.ok(numSrc.includes('e.stopPropagation();'));
  assert.ok(utilSrc.includes("container.addEventListener('wheel', handleWheel, { passive: false })"));
  assert.ok(utilSrc.includes("container.addEventListener('keydown', handleKeyDown)"));

  assert.ok(fsSrc.includes('useNumericPanelEnhancer(panelBodyRef)'));
  assert.ok(fsSrc.includes('<NumericInput'));
  assert.ok(fsSrc.includes('data-testid="fs-para-line-height"'));
  assert.ok(fsSrc.includes('data-testid="fs-first-indent"'));
  assert.ok(fsSrc.includes('data-testid="fs-space-before"'));
  assert.ok(fsSrc.includes('data-testid="fs-space-after"'));
  assert.ok(fsSrc.includes('data-testid="fs-left-indent"'));
  assert.ok(fsSrc.includes('data-testid="fs-right-indent"'));

  assert.ok(rwSrc.includes('useNumericPanelEnhancer(propsPanelRef)'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const modalPath = path.resolve(
  __dirname,
  '../src/pages/EditImagePage/components/WelcomeScreen/NewProjectModal.jsx'
);
const cssPath = path.resolve(
  __dirname,
  '../src/pages/EditImagePage/components/WelcomeScreen/NewProjectModal.module.css'
);

const modalSource = fs.readFileSync(modalPath, 'utf8').replace(/\r\n/g, '\n');
const cssSource = fs.readFileSync(cssPath, 'utf8').replace(/\r\n/g, '\n');

test('NewProjectModal defaults Document Name to Untitled Document and never uses Square 500', () => {
  assert.ok(
    modalSource.includes("useState('Untitled Document')"),
    'Default name state must be Untitled Document'
  );
  assert.ok(
    modalSource.includes("initialPreset?.name || 'Untitled Document'"),
    'useEffect initName must default to Untitled Document'
  );
  assert.ok(
    modalSource.includes("name.trim() || 'Untitled Document'"),
    'submitForm fallback name must be Untitled Document'
  );
  assert.ok(
    modalSource.includes('placeholder="Untitled Document"'),
    'Document Name input placeholder must be Untitled Document'
  );
  assert.equal(
    modalSource.includes('Square 500'),
    false,
    'Must never use dimension-based default name Square 500'
  );
  assert.equal(
    modalSource.includes('Square ${size}'),
    false,
    'Quick dimension selection must never generate Square ${size} names'
  );
});

test('NewProjectModal preserves custom document name when selecting presets', () => {
  assert.ok(
    modalSource.includes('if (!hasManualName) {\n      setName(preset.label'),
    'handleSelectPreset should only set preset.label when hasManualName is false'
  );
  assert.equal(
    modalSource.includes("name.startsWith('Untitled')"),
    false,
    'Must not overwrite custom names that happen to start with Untitled'
  );
});

test('NewProjectModal uses compact layout with side-by-side Document Name + Quick Dimensions and horizontal Unit + DPI', () => {
  assert.ok(modalSource.includes('styles.topNameQuickRow'), 'Must render topNameQuickRow');
  assert.ok(modalSource.includes('styles.dimsGridCompact'), 'Must render Canvas Dimensions');
  assert.ok(modalSource.includes('styles.unitDpiRow'), 'Must render Unit and Resolution horizontally');
  assert.ok(modalSource.includes('styles.bgOptionsRow'), 'Must render compact Background Fill row');

  assert.ok(cssSource.includes('.newProjectCard {\n  max-width: 680px;'), 'Compact modal max-width');
  assert.ok(cssSource.includes('.topNameQuickRow {'), 'CSS defines topNameQuickRow grid');
  assert.ok(cssSource.includes('.unitDpiRow {'), 'CSS defines unitDpiRow grid');
  assert.ok(cssSource.includes('.bgOptionsRow {\n  display: flex;'), 'Background options sit on left in compact flex row');
});

test('NewProjectModal hides sidebar, presets, unit/DPI, and background fill on mobile (< 768px) and offers common + Custom Size quick options', () => {
  assert.ok(modalSource.includes('COMMON_QUICK_PRESETS'));
  assert.ok(modalSource.includes('1920 × 1080 px'));
  assert.ok(modalSource.includes('1080 × 1920 px'));
  assert.ok(modalSource.includes('1200 × 800 px'));
  assert.ok(modalSource.includes('data-testid="quick-dim-option-custom"'));
  assert.ok(cssSource.includes('@media (max-width: 767px)'));
  assert.ok(
    cssSource.includes('.categorySidebar,\n  .presetStripWrap,\n  .unitDpiSection,\n  .bgFillSection {\n    display: none !important;\n  }')
  );
});

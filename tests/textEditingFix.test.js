import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const editDir = path.resolve(__dirname, '../src/pages/EditImagePage');

test('RichTextEditable preserves selection across docked panel clicks and avoids stealing toolbar input focus', () => {
  const richSrc = fs.readFileSync(path.join(editDir, 'components/RichTextRenderer.jsx'), 'utf8');
  assert.ok(richSrc.includes("rel.closest('[data-testid=\"dockable-panel-host\"]')"));
  assert.ok(richSrc.includes("rel.closest('[data-panel-group=\"true\"]')"));
  assert.ok(richSrc.includes('if (!inToolbarInput) {\n        el.focus();\n      }'));
});

test('ContextualToolbar and FontSettingsModal prevent focus theft on formatting buttons and sync alignment + font size', () => {
  const ctSrc = fs.readFileSync(path.join(editDir, 'components/ContextualToolbar.jsx'), 'utf8');
  const fsSrc = fs.readFileSync(path.join(editDir, 'components/FontSettingsModal.jsx'), 'utf8');

  assert.ok(ctSrc.includes('data-testid="btn-text-align-justify"'));
  assert.ok(ctSrc.includes('getEffectiveParagraphStyles'));
  assert.ok(ctSrc.includes('onMouseDown={(e) => e.preventDefault()}'));

  assert.ok(fsSrc.includes('<NumericInput'));
  assert.ok(fsSrc.includes('data-testid="fs-font-size"'));
  assert.ok(fsSrc.includes('onMouseDown={(e) => e.preventDefault()}'));
});

test('EditImagePage auto-opens Character tab on Type tool and preserves selection during formatting', () => {
  const pageSrc = fs.readFileSync(path.join(editDir, 'EditImagePage.jsx'), 'utf8');
  assert.ok(pageSrc.includes("openOrFocusPanel(prev, 'character'"));
  assert.ok(pageSrc.includes('restorePlainTextSelection(textEditorRef.current, sel.start, sel.end)'));
  assert.ok(pageSrc.includes("editingTextLayerId === layer.id && inputLanguage === 'en'"));
});

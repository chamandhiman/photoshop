import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wsDir = path.resolve(
  __dirname,
  '../src/pages/EditImagePage/components/WelcomeScreen'
);

const jsxSrc = fs.readFileSync(path.join(wsDir, 'WelcomeScreen.jsx'), 'utf8').replace(/\r\n/g, '\n');
const cssSrc = fs.readFileSync(path.join(wsDir, 'WelcomeScreen.module.css'), 'utf8').replace(/\r\n/g, '\n');

test('WelcomeScreen provides mobile Add New & Upload Image actions and fixed 2-item bottom navigation', () => {
  assert.ok(jsxSrc.includes('data-testid="mobile-home-actions"'));
  assert.ok(jsxSrc.includes('data-testid="mobile-home-add-new-btn"'));
  assert.ok(jsxSrc.includes('data-testid="mobile-home-upload-btn"'));
  assert.ok(jsxSrc.includes('<span>Upload Image</span>'));
  assert.ok(jsxSrc.includes('<MobileImagePickerSheet'));
  assert.ok(jsxSrc.includes('onLoadFiles?.(files)'));
  assert.ok(jsxSrc.includes('data-testid="mobile-home-bottom-nav"'));
  assert.ok(jsxSrc.includes('data-testid="mobile-home-nav-templates"'));
  assert.ok(jsxSrc.includes('data-testid="mobile-home-nav-add-new"'));
  assert.ok(jsxSrc.includes('loading="lazy"'));
  assert.ok(jsxSrc.includes('{tpl.width} × {tpl.height} px'));
});

test('WelcomeScreen reuses existing published templates, deleted-builtin filtering, and NewProjectModal', () => {
  assert.ok(jsxSrc.includes('listPublishedTemplates'));
  assert.ok(jsxSrc.includes('listDeletedBuiltinTemplateIds'));
  assert.ok(jsxSrc.includes('mergeTemplatesCatalog'));
  assert.ok(jsxSrc.includes('<NewProjectModal'));
});

test('WelcomeScreen mobile CSS hides hero illustration & upload dropzone, uses 2-col template grid, and respects safe-area insets', () => {
  assert.ok(cssSrc.includes('@media (max-width: 1023px)'));
  assert.ok(cssSrc.includes('@media (max-width: 767px)'));
  assert.ok(cssSrc.includes('.heroSection,\n  .compactUploadBar,\n  .templatesSubtext,\n  .desktopLabelOnly {\n    display: none;\n  }'));
  assert.ok(cssSrc.includes('grid-template-columns: repeat(2, minmax(0, 1fr));'));
  assert.ok(cssSrc.includes('env(safe-area-inset-bottom, 0px)'));
});

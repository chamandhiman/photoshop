import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const modalPath = path.resolve(
  __dirname,
  '../src/pages/EditImagePage/components/ExportAsModal.jsx'
);
const cssPath = path.resolve(
  __dirname,
  '../src/pages/EditImagePage/components/ExportAsModal.module.css'
);
const pagePath = path.resolve(
  __dirname,
  '../src/pages/EditImagePage/EditImagePage.jsx'
);

const modalSource = fs.readFileSync(modalPath, 'utf8').replace(/\r\n/g, '\n');
const cssSource = fs.readFileSync(cssPath, 'utf8').replace(/\r\n/g, '\n');
const pageSource = fs.readFileSync(pagePath, 'utf8').replace(/\r\n/g, '\n');

test('ExportAsModal renders two-column layout with live preview, zoom controls, checkerboard, and settings', () => {
  assert.ok(modalSource.includes('title="Export As"'), 'Title must be Export As');
  assert.ok(
    modalSource.includes('subtitle="Export flattened raster image"'),
    'Subtitle must match'
  );
  assert.ok(modalSource.includes('styles.previewPane'), 'Left preview pane must exist');
  assert.ok(modalSource.includes('styles.settingsPane'), 'Right settings pane must exist');
  assert.ok(modalSource.includes('data-testid="export-preview-image"'), 'Preview img testid');
  assert.ok(modalSource.includes('data-testid="btn-preview-zoom-out"'), 'Zoom out button');
  assert.ok(modalSource.includes('data-testid="btn-preview-zoom-fit"'), 'Zoom fit button');
  assert.ok(modalSource.includes('data-testid="btn-preview-zoom-in"'), 'Zoom in button');
  assert.ok(modalSource.includes('data-testid="btn-preview-checkerboard"'), 'Checkerboard toggle');
  assert.ok(modalSource.includes('data-testid="export-estimated-size"'), 'Estimated size display');
  assert.ok(modalSource.includes('URL.revokeObjectURL'), 'Must revoke temporary object URLs');
  assert.ok(modalSource.includes('previewReqIdRef'), 'Must guard against out-of-order preview resolves');
});

test('ExportAsModal preserves aspect ratio and responsive desktop/tablet/mobile rules', () => {
  assert.ok(cssSource.includes('object-fit: contain;'), 'Preview must maintain aspect ratio');
  assert.ok(cssSource.includes('@media (max-width: 820px)'), 'Tablet responsive breakpoint');
  assert.ok(cssSource.includes('@media (max-width: 640px)'), 'Mobile responsive breakpoint');
  assert.ok(cssSource.includes('.previewCheckerboard'), 'Checkerboard background style');
});

test('EditImagePage reuses renderDocumentCompositeCanvas for live preview and awaits export blob', () => {
  assert.ok(
    pageSource.includes('const handleGenerateExportPreview = useCallback('),
    'handleGenerateExportPreview must be defined'
  );
  assert.ok(
    pageSource.includes('onGeneratePreview={handleGenerateExportPreview}'),
    'ExportAsModal must receive onGeneratePreview'
  );
  assert.ok(
    pageSource.includes('await new Promise((resolve) => {\n      exportCanvas.toBlob('),
    'handleDownload must await exportCanvas.toBlob before finishing'
  );
});

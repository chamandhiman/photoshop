import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('Phase 3 wires lazy LaMa execution, cancellation, honest progress/retry UI, and new-layer history integration', () => {
  const editPage = fs.readFileSync(path.join(rootDir, 'src/pages/EditImagePage/EditImagePage.jsx'), 'utf8');
  assert.ok(editPage.includes("import('@/tools/objectRemover/lamaInpainting')"), 'Must dynamically import lamaInpainting');
  assert.ok(editPage.includes('handleExecuteObjectRemoval'), 'Missing handleExecuteObjectRemoval');
  assert.ok(editPage.includes('cancelInpainting'), 'Missing cancelInpainting wiring');
  assert.ok(editPage.includes('Preparing AI Object Removal'), 'Missing first-use model download title');
  assert.ok(editPage.includes('198.4 MiB'), 'Missing 198.4 MiB download description');
  assert.ok(editPage.includes('data-testid="object-removal-progress-panel"'), 'Missing progress panel');
  assert.ok(editPage.includes('data-testid="object-removal-retry-btn"'), 'Missing retry button');
  assert.ok(editPage.includes('data-testid="object-removal-run-cancel-btn"'), 'Missing cancel button');
  assert.ok(editPage.includes("pushHistory(null, nextLayers, 'Object Removal')"), 'Missing Object Removal history entry');
  assert.ok(editPage.includes('(Object Removed)'), 'Missing new result layer naming');

  const toolbar = fs.readFileSync(path.join(rootDir, 'src/pages/EditImagePage/components/ContextualToolbar.jsx'), 'utf8');
  assert.ok(toolbar.includes('data-testid="object-removal-execute-btn"'), 'Missing desktop Remove Object button');

  const mobile = fs.readFileSync(path.join(rootDir, 'src/pages/EditImagePage/components/MobileEditorPanel.jsx'), 'utf8');
  assert.ok(mobile.includes('data-testid="mobile-object-removal-execute-btn"'), 'Missing mobile Remove Object button');
});

test('Object Removal UI uses user-friendly messages without internal LaMa/ONNX/WASM terminology', () => {
  const editPage = fs.readFileSync(path.join(rootDir, 'src/pages/EditImagePage/EditImagePage.jsx'), 'utf8');
  for (const phrase of [
    'Removing unwanted object',
    'Preparing your image...',
    'Processing selected area...',
    'Preparing AI processing...',
    'Analysing surrounding image details...',
    'Filling the removed area...',
    'Blending the reconstructed area...',
    'Finalising your edited image...',
    'Object Removal uses advanced AI technology to reconstruct the area behind unwanted objects.',
  ]) {
    assert.ok(editPage.includes(phrase), `Missing user-friendly phrase: ${phrase}`);
  }

  const toolbar = fs.readFileSync(path.join(rootDir, 'src/pages/EditImagePage/components/ContextualToolbar.jsx'), 'utf8');
  assert.ok(toolbar.includes('objectRemovalPrimaryBtn'), 'Desktop Remove Object button must use objectRemovalPrimaryBtn');
  assert.ok(toolbar.includes('<Sparkles size={13} />'), 'Desktop Remove Object button must include Sparkles icon');

  const mobile = fs.readFileSync(path.join(rootDir, 'src/pages/EditImagePage/components/MobileEditorPanel.jsx'), 'utf8');
  assert.ok(mobile.includes('mobileObjRemovalPrimaryBtn'), 'Mobile Remove Object button must use mobileObjRemovalPrimaryBtn');
});

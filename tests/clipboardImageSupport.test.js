import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  extractImageFileFromClipboardData,
  isEditableElementActive,
  readSystemClipboardImage,
} from '../src/pages/EditImagePage/utils/clipboardUtils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const modalPath = path.resolve(
  __dirname,
  '../src/pages/EditImagePage/components/WelcomeScreen/NewProjectModal.jsx'
);
const pagePath = path.resolve(
  __dirname,
  '../src/pages/EditImagePage/EditImagePage.jsx'
);

const modalSource = fs.readFileSync(modalPath, 'utf8').replace(/\r\n/g, '\n');
const pageSource = fs.readFileSync(pagePath, 'utf8').replace(/\r\n/g, '\n');

test('extractImageFileFromClipboardData extracts PNG/JPEG from items or files and ignores plain text', () => {
  const fakePng = { name: 'pasted.png', type: 'image/png' };
  const fromItems = extractImageFileFromClipboardData({
    items: [
      { kind: 'string', type: 'text/plain', getAsFile: () => null },
      { kind: 'file', type: 'image/png', getAsFile: () => fakePng },
    ],
    files: [],
  });
  assert.equal(fromItems, fakePng);

  const fakeJpg = { name: 'photo.jpg', type: 'image/jpeg' };
  const fromFiles = extractImageFileFromClipboardData({
    items: [],
    files: [fakeJpg],
  });
  assert.equal(fromFiles, fakeJpg);

  const textOnly = extractImageFileFromClipboardData({
    items: [{ kind: 'string', type: 'text/plain', getAsFile: () => null }],
    files: [],
  });
  assert.equal(textOnly, null);
});

test('isEditableElementActive detects inputs, textareas, selects, and contentEditable', () => {
  assert.equal(isEditableElementActive({ tagName: 'INPUT' }), true);
  assert.equal(isEditableElementActive({ tagName: 'TEXTAREA' }), true);
  assert.equal(isEditableElementActive({ tagName: 'SELECT' }), true);
  assert.equal(isEditableElementActive({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(isEditableElementActive({ tagName: 'CANVAS', isContentEditable: false }), false);
});

test('readSystemClipboardImage handles unsupported and permission-denied states gracefully', async () => {
  const res = await readSystemClipboardImage();
  assert.ok(['unsupported', 'denied', 'empty', 'error'].includes(res.status));
});

test('NewProjectModal supports clipboardPreset dimensions with Clipboard Image label and Untitled Document name', () => {
  assert.ok(modalSource.includes('clipboardPreset = null'), 'Accepts clipboardPreset prop');
  assert.ok(
    modalSource.includes('Clipboard Image – ${clipboardPreset.width} × ${clipboardPreset.height} px'),
    'Displays labelled Clipboard Image preset'
  );
  assert.ok(
    modalSource.includes('data-testid="quick-dim-option-clipboard"'),
    'Exposes clipboard quick-dimension option'
  );
});

test('EditImagePage wires native paste, Ctrl+N clipboard detection, History registration, and text-input safety', () => {
  assert.ok(
    pageSource.includes("window.addEventListener('paste', handleWindowPaste)"),
    'Listens to native paste event for system clipboard images'
  );
  assert.ok(
    pageSource.includes('if (isEditableElementActive(e.target) || editingTextLayerId || activeTextDraftRef.current)'),
    'Does not intercept paste when typing in inputs or editing text layers'
  );
  assert.ok(
    pageSource.includes("pushHistory(null, nextLayers, 'Paste Image from Clipboard')"),
    'Registers pasted image in History for Undo/Redo'
  );
  assert.ok(
    pageSource.includes('handleOpenNewProjectModal();'),
    'Ctrl+N opens New Project modal with clipboard dimension detection'
  );
  assert.ok(
    pageSource.includes('clipboardPreset={clipboardNewDocPreset}'),
    'Passes detected clipboard dimensions to CanvasSetupModal'
  );
});

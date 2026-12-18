import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('MobileTopToolsBar implements horizontal primary tools and 4-column floating More Tools grid', () => {
  const jsx = fs.readFileSync(
    path.join(rootDir, 'src/pages/EditImagePage/components/MobileEditorPanel.jsx'),
    'utf8'
  );
  const css = fs.readFileSync(
    path.join(rootDir, 'src/pages/EditImagePage/components/MobileEditorPanel.module.css'),
    'utf8'
  );

  // Primary tools visible first: Move, Brush, Shapes, Text + More
  for (const id of ['move', 'brush', 'rect', 'text']) {
    assert.ok(jsx.includes(`id: '${id}'`), `Missing primary tool ${id}`);
  }
  assert.ok(jsx.includes('data-testid="mobile-tool-more"'));
  assert.ok(jsx.includes('data-testid="mobile-more-tools-menu"'));

  // 4-column floating grid overlay in CSS
  assert.ok(css.includes('grid-template-columns: repeat(4, minmax(0, 1fr))'));
  assert.ok(css.includes('position: absolute;'));

  // Outside pointerdown closes More grid
  assert.ok(jsx.includes("document.addEventListener('pointerdown', handleOutside, true)"));

  // All required More Tools grid items
  for (const id of [
    'image',
    'adjust',
    'effects',
    'filters',
    'resize',
    'crop',
    'rotate',
    'flip',
    'layer',
    'align',
    'distribute',
    'canvas',
    'rulers',
    'guides',
  ]) {
    assert.ok(jsx.includes(`id: '${id}'`), `Missing More grid tool ${id}`);
  }
});

test('Mobile Shape Properties panel implements 4 tabs (Properties, Transform, Rotate, Style), close without deselect, and collapsible Style accordions', () => {
  const jsx = fs.readFileSync(
    path.join(rootDir, 'src/pages/EditImagePage/components/MobileEditorPanel.jsx'),
    'utf8'
  );

  assert.ok(jsx.includes('data-testid="mobile-shape-panel"'));
  assert.ok(jsx.includes('data-testid="mobile-shape-close-btn"'));
  assert.ok(jsx.includes('data-testid={`mobile-shape-tab-${t.id}`}'));
  for (const tabId of ['properties', 'transform', 'rotate', 'style']) {
    assert.ok(jsx.includes(`id: '${tabId}'`), `Missing shape tab ${tabId}`);
  }

  // Properties tab controls
  assert.ok(jsx.includes('data-testid="mobile-shape-width-input"'));
  assert.ok(jsx.includes('data-testid="mobile-shape-height-input"'));
  assert.ok(jsx.includes('data-testid="mobile-shape-lock-aspect-btn"'));
  assert.ok(jsx.includes('data-testid="mobile-shape-transform-free-btn"'));
  assert.ok(jsx.includes('data-testid="mobile-shape-fill-input"'));
  assert.ok(jsx.includes('data-testid="mobile-shape-stroke-input"'));
  assert.ok(jsx.includes('data-testid="mobile-shape-radius-slider"'));
  assert.ok(jsx.includes('data-testid="mobile-shape-opacity-slider"'));

  // Transform tab controls
  assert.ok(jsx.includes('data-testid="mobile-shape-x-input"'));
  assert.ok(jsx.includes('data-testid="mobile-shape-y-input"'));
  assert.ok(jsx.includes('data-testid="mobile-shape-flip-h"'));
  assert.ok(jsx.includes('data-testid="mobile-shape-flip-v"'));
  assert.ok(jsx.includes('data-testid="mobile-shape-align-h"'));

  // Rotate tab controls
  assert.ok(jsx.includes('data-testid="mobile-rotate-slider"'));
  assert.ok(jsx.includes('data-testid="mobile-rotate-left-90"'));
  assert.ok(jsx.includes('data-testid="mobile-rotate-right-90"'));
  assert.ok(jsx.includes('data-testid="mobile-rotate-reset"'));
  assert.ok(jsx.includes('data-testid="mobile-rotate-done-btn"'));
  assert.ok(jsx.includes('data-testid="mobile-rotate-cancel-btn"'));

  // Style tab expandable sections (collapsed by default)
  assert.ok(jsx.includes('const [expandedStyleEffect, setExpandedStyleEffect] = useState(null);'));
  assert.ok(jsx.includes('data-testid="mobile-shape-style-shadow-toggle"'));
  assert.ok(jsx.includes('data-testid="mobile-shape-style-inner-shadow-toggle"'));
  assert.ok(jsx.includes('data-testid="mobile-shape-style-glow-toggle"'));
  assert.ok(jsx.includes('data-testid="mobile-shape-style-blur-toggle"'));
  assert.ok(jsx.includes('data-testid="mobile-shape-style-stroke-toggle"'));
});

test('MobileObjectActionsBar includes Duplicate, Copy, conditional Paste, Delete, Lock/Unlock, and More', () => {
  const barJsx = fs.readFileSync(
    path.join(rootDir, 'src/pages/EditImagePage/components/MobileObjectActionsBar.jsx'),
    'utf8'
  );

  assert.ok(barJsx.includes('data-testid="mobile-object-duplicate"'));
  assert.ok(barJsx.includes('data-testid="mobile-object-copy"'));
  assert.ok(barJsx.includes('{hasClipboardContent && ('));
  assert.ok(barJsx.includes('data-testid="mobile-object-paste"'));
  assert.ok(barJsx.includes('data-testid="mobile-object-delete"'));
  assert.ok(barJsx.includes('data-testid="mobile-object-lock"'));
  assert.ok(barJsx.includes('data-testid="mobile-object-more"'));
});

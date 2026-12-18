import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const compDir = path.resolve(__dirname, '../src/pages/EditImagePage/components');
const readComp = (rel) => fs.readFileSync(path.join(compDir, rel), 'utf8').replace(/\r\n/g, '\n');

const appMenuJsx = readComp('ApplicationMenuBar.jsx');
const appMenuCss = readComp('ApplicationMenuBar.module.css');
const leftToolJsx = readComp('LeftToolPanel.jsx');
const leftToolCss = readComp('LeftToolPanel.module.css');
const dockHostJsx = readComp('DockablePanels/DockablePanelHost.jsx');
const dockHostCss = readComp('DockablePanels/DockablePanelHost.module.css');
const bottomBarJsx = readComp('BottomStatusBar.jsx');
const bottomBarCss = readComp('BottomStatusBar.module.css');
const mobilePanelJsx = readComp('MobileEditorPanel.jsx');
const mobilePanelCss = readComp('MobileEditorPanel.module.css');
const pageCss = fs.readFileSync(path.resolve(__dirname, '../src/pages/EditImagePage/EditImagePage.module.css'), 'utf8').replace(/\r\n/g, '\n');

test('Desktop sidebars are hidden on mobile (< 768px) and floating cloud warnings are suppressed on mobile', () => {
  assert.ok(leftToolCss.includes('@media (max-width: 767px) {\n  .leftToolPanel {\n    display: none !important;\n  }\n}'));
  assert.ok(dockHostCss.includes('.dockedColumn,\n  .workspaceToolbarRail,\n  .floatingOverlay {\n    display: none !important;\n  }'));
  assert.ok(pageCss.includes('.cloudRecoveryFloatingStack {\n    display: none !important;\n  }'));
});

test('Mobile header includes doc name, Undo, Redo, Layers, compact CloudStatusBadge, and More menu; tablet header scrolls horizontally', () => {
  assert.ok(appMenuJsx.includes('data-testid="mobile-header-doc-name"'));
  assert.ok(appMenuJsx.includes('data-testid="mobile-undo-btn"'));
  assert.ok(appMenuJsx.includes('data-testid="mobile-redo-btn"'));
  assert.ok(appMenuJsx.includes('data-testid="mobile-layers-btn"'));
  assert.ok(appMenuJsx.includes('<CloudStatusBadge compact />'));
  assert.ok(appMenuJsx.includes('data-testid="mobile-workspace-menu-btn"'));
  assert.ok(appMenuCss.includes('@media (min-width: 768px) and (max-width: 1023px)'));
});

test('LeftToolPanel supports tablet collapse toggle and MobileTopToolsBar renders essential tools', () => {
  assert.ok(leftToolJsx.includes('data-testid="left-toolbar-tablet-toggle"'));
  assert.ok(mobilePanelJsx.includes('data-testid="mobile-essential-tools"'));
  for (const id of ['marquee-rect', 'move', 'brush', 'pencil', 'rect', 'text', 'more']) {
    assert.ok(mobilePanelJsx.includes(`data-testid={\`mobile-tool-\${tool.id}\`}`) || id === 'more');
  }
  assert.ok(mobilePanelJsx.includes('data-testid="mobile-tool-more"'));
});

test('BottomStatusBar renders fixed 5-category mobile navigation (Image | Adjust | Effects | Filters | Resize)', () => {
  assert.ok(bottomBarJsx.includes('data-testid="mobile-bottom-toolbar"'));
  assert.ok(bottomBarJsx.includes('data-testid="mobile-nav-image"'));
  assert.ok(bottomBarJsx.includes('data-testid="mobile-nav-adjust"'));
  assert.ok(bottomBarJsx.includes('data-testid="mobile-nav-effects"'));
  assert.ok(bottomBarJsx.includes('data-testid="mobile-nav-filters"'));
  assert.ok(bottomBarJsx.includes('data-testid="mobile-nav-resize"'));
  assert.ok(bottomBarCss.includes('grid-template-columns: repeat(5, minmax(0, 1fr))'));
});

test('MobileEditorPanel implements Image picker + camera, Adjust, Effects, Filters, Blur, Noise, Resize, Before/After, and contextual tool controls', () => {
  assert.ok(mobilePanelJsx.includes('data-testid="mobile-image-picker-sheet"'));
  assert.ok(mobilePanelJsx.includes('data-testid="mobile-pick-gallery"'));
  assert.ok(mobilePanelJsx.includes('data-testid="mobile-pick-camera"'));
  assert.ok(mobilePanelJsx.includes('capture="environment"'));
  assert.ok(mobilePanelJsx.includes('data-testid="mobile-before-after-btn"'));
  assert.ok(mobilePanelJsx.includes('data-testid="mobile-adj-apply"'));
  assert.ok(mobilePanelJsx.includes('data-testid="mobile-effect-apply"'));
  assert.ok(mobilePanelJsx.includes('data-testid="mobile-blur-radius"'));
  assert.ok(mobilePanelJsx.includes('data-testid="mobile-noise-amount"'));
  assert.ok(mobilePanelJsx.includes('data-testid="mobile-resize-apply"'));
  assert.ok(mobilePanelJsx.includes('SearchableFontSelect'));
  assert.ok(mobilePanelJsx.includes('data-testid="mobile-contextual-panel"'));
  assert.ok(mobilePanelCss.includes('order: 3;'));
});

test('DockablePanelHost provides draggable Layers bottom sheet with 3 snap states', () => {
  assert.ok(dockHostJsx.includes('data-testid="mobile-sheet-drag-handle"'));
  assert.ok(dockHostCss.includes('.mobileSheetCollapsed'));
  assert.ok(dockHostCss.includes('.mobileSheetHalf'));
  assert.ok(dockHostCss.includes('.mobileSheetExpanded'));
});

test('MobileHamburgerMenu uses modern accordion Editor Menu instead of legacy desktop menu list', () => {
  const menuJsx = readComp('MobileEditorMenus.jsx');
  const menuCss = readComp('MobileEditorMenus.module.css');

  assert.ok(!menuJsx.includes('ROOT_MENUS'));
  assert.ok(menuJsx.includes('data-testid="mobile-editor-menu-title"'));
  for (const sec of ['DOCUMENT', 'EDIT', 'CANVAS & IMAGE', 'LAYERS', 'SELECTION', 'EFFECTS', 'VIEW']) {
    assert.ok(menuJsx.includes(`title: '${sec}'`), `Missing section ${sec}`);
  }
  assert.ok(menuJsx.includes("const [expandedSection, setExpandedSection] = useState('document')"));
  assert.ok(menuCss.includes('background: #0e1022;'));
  assert.ok(menuCss.includes('env(safe-area-inset-top, 0px)'));
  assert.ok(menuCss.includes('env(safe-area-inset-bottom, 0px)'));
});

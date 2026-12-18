import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PANEL_IDS,
  MAX_PANEL_GROUPS,
  createInitialPanelManagerState,
  isPanelOpen,
  findGroupByPanelId,
  openOrFocusPanel,
  togglePanel,
  closePanel,
  closeGroup,
  moveGroup,
  resizeGroup,
  bringGroupToFront,
  dockPanel,
  undockPanel,
  reorderTab,
  activateTab,
} from '../src/pages/EditImagePage/components/DockablePanels/panelManagerState.js';

const WS_RECT = { width: 1400, height: 800 };

test('Fresh editor opens with Layers and Character docked in one shared frame with Layers active by default', () => {
  const state = createInitialPanelManagerState();
  assert.equal(state.groups.length, 1);
  assert.deepEqual(state.groups[0].panels, ['layers', 'character']);
  assert.equal(state.groups[0].activePanelId, 'layers');
  assert.equal(state.groups[0].dockedSide, 'right');
  assert.equal(state.groups[0].dockFlex, 1);

  assert.equal(isPanelOpen(state, 'layers'), true);
  assert.equal(isPanelOpen(state, 'character'), true);
  for (const id of PANEL_IDS.filter((p) => p !== 'layers' && p !== 'character')) {
    assert.equal(isPanelOpen(state, id), false, `${id} must be closed on initial load`);
  }
});

test('Toolbar icons implement true toggle behaviour and Type tool activates Character tab in shared dock', () => {
  let state = createInitialPanelManagerState();

  // Activating Character via openOrFocusPanel switches active tab in the same docked frame
  state = openOrFocusPanel(state, 'character', WS_RECT);
  assert.equal(state.groups.length, 1);
  assert.equal(state.groups[0].activePanelId, 'character');

  // Click Character icon via togglePanel -> closes Character; Layers remains open
  state = togglePanel(state, 'character', WS_RECT);
  assert.equal(isPanelOpen(state, 'character'), false);
  assert.equal(isPanelOpen(state, 'layers'), true);

  // Click Character icon again -> reopens Character inside the same docked frame
  state = togglePanel(state, 'character', WS_RECT);
  assert.equal(isPanelOpen(state, 'character'), true);
  assert.equal(findGroupByPanelId(state, 'character').id, findGroupByPanelId(state, 'layers').id);

  // Click Properties -> opens Properties without opening History or Channels
  state = togglePanel(state, 'properties', WS_RECT);
  assert.equal(isPanelOpen(state, 'properties'), true);
  assert.equal(isPanelOpen(state, 'history'), false);
  assert.equal(isPanelOpen(state, 'channels'), false);

  // Click History -> opens History; closing History via closePanel leaves Properties and Layers open
  state = togglePanel(state, 'history', WS_RECT);
  assert.equal(isPanelOpen(state, 'history'), true);
  state = closePanel(state, 'history');
  assert.equal(isPanelOpen(state, 'history'), false);
  assert.equal(isPanelOpen(state, 'properties'), true);
  assert.equal(isPanelOpen(state, 'layers'), true);
});

test('Reopening a moved & closed panel restores default right-side position', () => {
  let state = createInitialPanelManagerState();
  state = togglePanel(state, 'properties', WS_RECT);
  const propGrp = findGroupByPanelId(state, 'properties');

  // Move to left side, close, then reopen
  state = moveGroup(state, propGrp.id, 30, 40, WS_RECT);
  assert.equal(findGroupByPanelId(state, 'properties').x, 30);

  state = closeGroup(state, propGrp.id);
  assert.equal(isPanelOpen(state, 'properties'), false);

  state = openOrFocusPanel(state, 'properties', WS_RECT);
  const reopened = findGroupByPanelId(state, 'properties');
  assert.equal(isPanelOpen(state, 'properties'), true);
  assert.equal(reopened.dockedSide, 'right');
});

test('Enforces maximum of 3 panel groups and supports tab reordering, moving, resizing, and zIndex stacking', () => {
  let state = createInitialPanelManagerState();
  state = togglePanel(state, 'properties', WS_RECT);
  state = togglePanel(state, 'paragraph', WS_RECT);
  state = togglePanel(state, 'history', WS_RECT);

  const gText = findGroupByPanelId(state, 'properties');
  const gDoc = findGroupByPanelId(state, 'layers');
  assert.deepEqual(gText.panels, ['properties', 'paragraph']);
  assert.deepEqual(gDoc.panels, ['layers', 'character', 'history']);

  // Reorder tabs
  state = reorderTab(state, gText.id, 0, 1);
  assert.deepEqual(findGroupByPanelId(state, 'properties').panels, ['paragraph', 'properties']);

  // Undock paragraph -> 3rd group (allowed)
  state = undockPanel(state, gText.id, 'paragraph', 120, 80, WS_RECT);
  assert.equal(state.groups.length, 3);

  // Attempt to undock history -> would be 4th group, must be prevented
  state = undockPanel(state, findGroupByPanelId(state, 'history').id, 'history', 200, 140, WS_RECT);
  assert.equal(state.groups.length, MAX_PANEL_GROUPS);

  // Resize and zIndex stacking
  const paraFloat = findGroupByPanelId(state, 'paragraph');
  state = resizeGroup(state, paraFloat.id, { x: 120, y: 80, width: 320, height: 360 }, WS_RECT);
  assert.equal(findGroupByPanelId(state, 'paragraph').width, 320);

  state = activateTab(state, gDoc.id, 'layers');
  assert.ok(
    findGroupByPanelId(state, 'layers').zIndex > findGroupByPanelId(state, 'paragraph').zIndex
  );
  state = bringGroupToFront(state, paraFloat.id);
  assert.ok(
    findGroupByPanelId(state, 'paragraph').zIndex > findGroupByPanelId(state, 'layers').zIndex
  );

  // Dock back as tab
  state = dockPanel(state, paraFloat.id, 'paragraph', gDoc.id, 'center', WS_RECT);
  assert.equal(findGroupByPanelId(state, 'paragraph').id, gDoc.id);
});

test('DockablePanelHost uses togglePanel on toolbar click and preserves AssetsOverlay modal', () => {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const hostSrc = fs.readFileSync(
    path.resolve(__dirname, '../src/pages/EditImagePage/components/DockablePanels/DockablePanelHost.jsx'),
    'utf8'
  );
  const pageSrc = fs.readFileSync(
    path.resolve(__dirname, '../src/pages/EditImagePage/EditImagePage.jsx'),
    'utf8'
  );

  assert.ok(hostSrc.includes('togglePanel(prev, item.id, ws)'));
  assert.ok(hostSrc.includes('onToggleAssets?.()'));
  assert.ok(pageSrc.includes('<AssetsOverlay'));
});

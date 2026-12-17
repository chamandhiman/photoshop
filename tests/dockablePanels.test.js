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

test('Fresh editor opens with ONLY Layers visible and occupying full available dock height', () => {
  const state = createInitialPanelManagerState();
  assert.equal(state.groups.length, 1);
  assert.deepEqual(state.groups[0].panels, ['layers']);
  assert.equal(state.groups[0].activePanelId, 'layers');
  assert.equal(state.groups[0].dockedSide, 'right');
  assert.equal(state.groups[0].dockFlex, 1);

  assert.equal(isPanelOpen(state, 'layers'), true);
  for (const id of PANEL_IDS.filter((p) => p !== 'layers')) {
    assert.equal(isPanelOpen(state, id), false, `${id} must be closed on initial load`);
  }
});

test('Toolbar icons implement true toggle behaviour and match panel visibility', () => {
  let state = createInitialPanelManagerState();

  // Click Layers icon -> closes Layers
  state = togglePanel(state, 'layers', WS_RECT);
  assert.equal(isPanelOpen(state, 'layers'), false);
  assert.equal(state.groups.length, 0);

  // Click Layers icon again -> reopens Layers at default right-side docked position
  state = togglePanel(state, 'layers', WS_RECT);
  assert.equal(isPanelOpen(state, 'layers'), true);
  const layersGrp = findGroupByPanelId(state, 'layers');
  assert.equal(layersGrp.dockedSide, 'right');

  // Click Text (character) -> opens Character without opening Properties or History; Layers stays open
  state = togglePanel(state, 'character', WS_RECT);
  assert.equal(isPanelOpen(state, 'character'), true);
  assert.equal(isPanelOpen(state, 'layers'), true);
  assert.equal(isPanelOpen(state, 'properties'), false);
  assert.equal(isPanelOpen(state, 'history'), false);

  // Click Text again -> closes Character; Layers remains open
  state = togglePanel(state, 'character', WS_RECT);
  assert.equal(isPanelOpen(state, 'character'), false);
  assert.equal(isPanelOpen(state, 'layers'), true);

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
  state = togglePanel(state, 'character', WS_RECT);
  const charGrp = findGroupByPanelId(state, 'character');

  // Move to left side, close, then reopen
  state = moveGroup(state, charGrp.id, 30, 40, WS_RECT);
  assert.equal(findGroupByPanelId(state, 'character').x, 30);

  state = closeGroup(state, charGrp.id);
  assert.equal(isPanelOpen(state, 'character'), false);

  state = openOrFocusPanel(state, 'character', WS_RECT);
  const reopened = findGroupByPanelId(state, 'character');
  assert.equal(isPanelOpen(state, 'character'), true);
  assert.equal(reopened.dockedSide, 'right');
});

test('Enforces maximum of 3 panel groups and supports tab reordering, moving, resizing, and zIndex stacking', () => {
  let state = createInitialPanelManagerState();
  state = togglePanel(state, 'character', WS_RECT);
  state = togglePanel(state, 'properties', WS_RECT);
  state = togglePanel(state, 'history', WS_RECT);

  const gText = findGroupByPanelId(state, 'character');
  const gDoc = findGroupByPanelId(state, 'layers');
  assert.deepEqual(gText.panels, ['character', 'properties']);
  assert.deepEqual(gDoc.panels, ['layers', 'history']);

  // Reorder tabs
  state = reorderTab(state, gText.id, 0, 1);
  assert.deepEqual(findGroupByPanelId(state, 'character').panels, ['properties', 'character']);

  // Undock character -> 3rd group (allowed)
  state = undockPanel(state, gText.id, 'character', 120, 80, WS_RECT);
  assert.equal(state.groups.length, 3);

  // Attempt to undock history -> would be 4th group, must be prevented
  state = undockPanel(state, findGroupByPanelId(state, 'history').id, 'history', 200, 140, WS_RECT);
  assert.equal(state.groups.length, MAX_PANEL_GROUPS);

  // Resize and zIndex stacking
  const charFloat = findGroupByPanelId(state, 'character');
  state = resizeGroup(state, charFloat.id, { x: 120, y: 80, width: 320, height: 360 }, WS_RECT);
  assert.equal(findGroupByPanelId(state, 'character').width, 320);

  state = activateTab(state, gDoc.id, 'layers');
  assert.ok(
    findGroupByPanelId(state, 'layers').zIndex > findGroupByPanelId(state, 'character').zIndex
  );
  state = bringGroupToFront(state, charFloat.id);
  assert.ok(
    findGroupByPanelId(state, 'character').zIndex > findGroupByPanelId(state, 'layers').zIndex
  );

  // Dock back as tab
  state = dockPanel(state, charFloat.id, 'character', gDoc.id, 'center', WS_RECT);
  assert.equal(findGroupByPanelId(state, 'character').id, gDoc.id);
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

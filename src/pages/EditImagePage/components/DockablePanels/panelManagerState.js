export const PANEL_IDS = [
  'character',
  'paragraph',
  'effects',
  'properties',
  'layers',
  'history',
  'channels',
];

export const MAX_PANEL_GROUPS = 3;

export const PANEL_DEFS = {
  character: {
    id: 'character',
    title: 'Character',
    shortTitle: 'Char',
    defaultGroupKey: 'text-properties',
    defaultWidth: 300,
    defaultHeight: 340,
    minWidth: 240,
    minHeight: 200,
  },
  paragraph: {
    id: 'paragraph',
    title: 'Paragraph',
    shortTitle: 'Para',
    defaultGroupKey: 'text-properties',
    defaultWidth: 300,
    defaultHeight: 340,
    minWidth: 240,
    minHeight: 200,
  },
  effects: {
    id: 'effects',
    title: 'Effects',
    shortTitle: 'Fx',
    defaultGroupKey: 'text-properties',
    defaultWidth: 300,
    defaultHeight: 340,
    minWidth: 240,
    minHeight: 200,
  },
  properties: {
    id: 'properties',
    title: 'Properties',
    shortTitle: 'Props',
    defaultGroupKey: 'text-properties',
    defaultWidth: 300,
    defaultHeight: 320,
    minWidth: 240,
    minHeight: 180,
  },
  layers: {
    id: 'layers',
    title: 'Layers',
    shortTitle: 'Layers',
    defaultGroupKey: 'doc-layers',
    defaultWidth: 300,
    defaultHeight: 340,
    minWidth: 240,
    minHeight: 180,
  },
  history: {
    id: 'history',
    title: 'History',
    shortTitle: 'History',
    defaultGroupKey: 'doc-layers',
    defaultWidth: 300,
    defaultHeight: 300,
    minWidth: 240,
    minHeight: 160,
  },
  channels: {
    id: 'channels',
    title: 'Channels',
    shortTitle: 'Channels',
    defaultGroupKey: 'doc-layers',
    defaultWidth: 300,
    defaultHeight: 260,
    minWidth: 240,
    minHeight: 160,
  },
};

export const TOOLBAR_RAIL_WIDTH = 42;
export const DEFAULT_DOCK_WIDTH = 300;

let groupSeq = 1;
export function nextGroupId() {
  groupSeq += 1;
  return `grp-${groupSeq}`;
}

export function clampGroupBounds(bounds, workspaceRect) {
  const wsW = Math.max(320, Number(workspaceRect?.width) || 1200);
  const wsH = Math.max(240, Number(workspaceRect?.height) || 720);
  const minW = bounds.minWidth || 240;
  const minH = bounds.minHeight || 160;
  const maxW = Math.max(minW, wsW - TOOLBAR_RAIL_WIDTH - 12);
  const maxH = Math.max(minH, wsH - 12);

  const width = Math.max(minW, Math.min(maxW, Math.round(bounds.width || DEFAULT_DOCK_WIDTH)));
  const height = Math.max(minH, Math.min(maxH, Math.round(bounds.height || 300)));

  const maxX = Math.max(0, wsW - TOOLBAR_RAIL_WIDTH - width);
  const maxY = Math.max(0, wsH - height);
  const x = Math.max(0, Math.min(maxX, Math.round(bounds.x ?? maxX)));
  const y = Math.max(0, Math.min(maxY, Math.round(bounds.y ?? 12)));

  return { x, y, width, height };
}

export function computeDefaultRightPosition(panelId, workspaceRect) {
  const def = PANEL_DEFS[panelId] || PANEL_DEFS.properties;
  const wsW = Math.max(320, Number(workspaceRect?.width) || 1200);
  const wsH = Math.max(240, Number(workspaceRect?.height) || 720);

  const width = Math.min(def.defaultWidth, Math.max(def.minWidth, wsW - TOOLBAR_RAIL_WIDTH - 16));
  const height = Math.min(def.defaultHeight, Math.max(def.minHeight, wsH - 24));
  const x = Math.max(8, wsW - TOOLBAR_RAIL_WIDTH - width - 10);

  const isDocGroup = def.defaultGroupKey === 'doc-layers';
  const y = isDocGroup ? Math.min(Math.max(12, wsH - height - 12), 280) : 12;

  return clampGroupBounds(
    { x, y, width, height, minWidth: def.minWidth, minHeight: def.minHeight },
    workspaceRect
  );
}

export function createInitialPanelManagerState() {
  return {
    dockWidth: DEFAULT_DOCK_WIDTH,
    nextZIndex: 100,
    closedPanels: ['character', 'paragraph', 'effects', 'properties', 'history', 'channels'],
    groups: [
      {
        id: 'grp-doc-layers',
        dockedSide: 'right',
        dockOrder: 1,
        dockFlex: 1,
        x: 0,
        y: 0,
        width: DEFAULT_DOCK_WIDTH,
        height: 600,
        zIndex: 91,
        panels: ['layers'],
        activePanelId: 'layers',
      },
    ],
  };
}

export function findGroupByPanelId(state, panelId) {
  return state.groups.find((g) => g.panels.includes(panelId)) || null;
}

export function isPanelOpen(state, panelId) {
  return Boolean(findGroupByPanelId(state, panelId));
}

export function bringGroupToFront(state, groupId) {
  const target = state.groups.find((g) => g.id === groupId);
  if (!target) return state;
  const z = state.nextZIndex;
  return {
    ...state,
    nextZIndex: z + 1,
    groups: state.groups.map((g) => (g.id === groupId ? { ...g, zIndex: z } : g)),
  };
}

export function openOrFocusPanel(state, panelId, workspaceRect) {
  const def = PANEL_DEFS[panelId];
  if (!def) return state;
  const existingGroup = findGroupByPanelId(state, panelId);
  const z = state.nextZIndex;

  if (existingGroup) {
    return {
      ...state,
      nextZIndex: z + 1,
      groups: state.groups.map((g) =>
        g.id === existingGroup.id ? { ...g, activePanelId: panelId, zIndex: z } : g
      ),
    };
  }

  // Prefer rejoining its default docked companion group if that group exists
  const companionGroup = state.groups.find(
    (g) =>
      g.dockedSide === 'right' &&
      g.panels.some((pid) => PANEL_DEFS[pid]?.defaultGroupKey === def.defaultGroupKey)
  );

  if (companionGroup) {
    return {
      ...state,
      nextZIndex: z + 1,
      closedPanels: state.closedPanels.filter((id) => id !== panelId),
      groups: state.groups.map((g) =>
        g.id === companionGroup.id
          ? {
              ...g,
              panels: g.panels.includes(panelId) ? g.panels : [...g.panels, panelId],
              activePanelId: panelId,
              zIndex: z,
            }
          : g
      ),
    };
  }

  // Enforce max 3 panel groups/frames in the workspace
  if (state.groups.length >= MAX_PANEL_GROUPS) {
    const fallbackGroup = state.groups[0];
    return {
      ...state,
      nextZIndex: z + 1,
      closedPanels: state.closedPanels.filter((id) => id !== panelId),
      groups: state.groups.map((g) =>
        g.id === fallbackGroup.id
          ? {
              ...g,
              panels: g.panels.includes(panelId) ? g.panels : [...g.panels, panelId],
              activePanelId: panelId,
              zIndex: z,
            }
          : g
      ),
    };
  }

  // Reopen closed panel at its default right-side docked position
  const bounds = computeDefaultRightPosition(panelId, workspaceRect);
  const isDocGroup = def.defaultGroupKey === 'doc-layers';
  const newGroup = {
    id: isDocGroup ? 'grp-doc-layers' : 'grp-text-properties',
    dockedSide: 'right',
    dockOrder: isDocGroup ? 1 : 0,
    dockFlex: 1,
    ...bounds,
    zIndex: z,
    panels: [panelId],
    activePanelId: panelId,
  };
  // Ensure unique group id if a floating group already reused that id
  if (state.groups.some((g) => g.id === newGroup.id)) {
    newGroup.id = nextGroupId();
  }

  return {
    ...state,
    nextZIndex: z + 1,
    closedPanels: state.closedPanels.filter((id) => id !== panelId),
    groups: [...state.groups, newGroup],
  };
}

export function togglePanel(state, panelId, workspaceRect) {
  if (!PANEL_DEFS[panelId]) return state;
  if (isPanelOpen(state, panelId)) {
    return closePanel(state, panelId);
  }
  return openOrFocusPanel(state, panelId, workspaceRect);
}

export function closePanel(state, panelId) {
  const group = findGroupByPanelId(state, panelId);
  if (!group) {
    if (state.closedPanels.includes(panelId)) return state;
    return { ...state, closedPanels: [...state.closedPanels, panelId] };
  }

  const remaining = group.panels.filter((id) => id !== panelId);
  const nextClosed = state.closedPanels.includes(panelId)
    ? state.closedPanels
    : [...state.closedPanels, panelId];

  if (remaining.length === 0) {
    return {
      ...state,
      closedPanels: nextClosed,
      groups: state.groups.filter((g) => g.id !== group.id),
    };
  }

  const nextActive = group.activePanelId === panelId ? remaining[0] : group.activePanelId;
  return {
    ...state,
    closedPanels: nextClosed,
    groups: state.groups.map((g) =>
      g.id === group.id ? { ...g, panels: remaining, activePanelId: nextActive } : g
    ),
  };
}

export function closeGroup(state, groupId) {
  const group = state.groups.find((g) => g.id === groupId);
  if (!group) return state;
  const closedSet = new Set([...state.closedPanels, ...group.panels]);
  return {
    ...state,
    closedPanels: Array.from(closedSet),
    groups: state.groups.filter((g) => g.id !== groupId),
  };
}

export function activateTab(state, groupId, panelId) {
  const z = state.nextZIndex;
  return {
    ...state,
    nextZIndex: z + 1,
    groups: state.groups.map((g) =>
      g.id === groupId && g.panels.includes(panelId)
        ? { ...g, activePanelId: panelId, zIndex: z }
        : g
    ),
  };
}

export function reorderTab(state, groupId, fromIndex, toIndex) {
  const group = state.groups.find((g) => g.id === groupId);
  if (!group) return state;
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= group.panels.length ||
    toIndex >= group.panels.length ||
    fromIndex === toIndex
  ) {
    return state;
  }
  const nextPanels = [...group.panels];
  const [moved] = nextPanels.splice(fromIndex, 1);
  nextPanels.splice(toIndex, 0, moved);
  return {
    ...state,
    groups: state.groups.map((g) => (g.id === groupId ? { ...g, panels: nextPanels } : g)),
  };
}

export function moveGroup(state, groupId, x, y, workspaceRect) {
  const group = state.groups.find((g) => g.id === groupId);
  if (!group) return state;
  const activeDef = PANEL_DEFS[group.activePanelId] || PANEL_DEFS.properties;
  const clamped = clampGroupBounds(
    {
      x,
      y,
      width: group.width || state.dockWidth,
      height: group.height || activeDef.defaultHeight,
      minWidth: activeDef.minWidth,
      minHeight: activeDef.minHeight,
    },
    workspaceRect
  );
  const z = state.nextZIndex;
  return {
    ...state,
    nextZIndex: z + 1,
    groups: state.groups.map((g) =>
      g.id === groupId
        ? {
            ...g,
            dockedSide: null,
            ...clamped,
            zIndex: z,
          }
        : g
    ),
  };
}

export function resizeGroup(state, groupId, nextBounds, workspaceRect) {
  const group = state.groups.find((g) => g.id === groupId);
  if (!group) return state;
  const activeDef = PANEL_DEFS[group.activePanelId] || PANEL_DEFS.properties;
  const clamped = clampGroupBounds(
    {
      ...nextBounds,
      minWidth: activeDef.minWidth,
      minHeight: activeDef.minHeight,
    },
    workspaceRect
  );
  return {
    ...state,
    groups: state.groups.map((g) => (g.id === groupId ? { ...g, ...clamped } : g)),
  };
}

export function undockPanel(state, sourceGroupId, panelId, x, y, workspaceRect) {
  const sourceGroup = state.groups.find((g) => g.id === sourceGroupId);
  if (!sourceGroup || !sourceGroup.panels.includes(panelId)) return state;
  const def = PANEL_DEFS[panelId] || PANEL_DEFS.properties;
  const z = state.nextZIndex;

  if (sourceGroup.panels.length === 1) {
    return moveGroup(state, sourceGroupId, x, y, workspaceRect);
  }

  // Enforce max 3 panel groups/frames
  if (state.groups.length >= MAX_PANEL_GROUPS) {
    return state;
  }

  const remaining = sourceGroup.panels.filter((id) => id !== panelId);
  const nextActive = sourceGroup.activePanelId === panelId ? remaining[0] : sourceGroup.activePanelId;
  const clamped = clampGroupBounds(
    {
      x,
      y,
      width: def.defaultWidth,
      height: def.defaultHeight,
      minWidth: def.minWidth,
      minHeight: def.minHeight,
    },
    workspaceRect
  );

  const newGroup = {
    id: nextGroupId(),
    dockedSide: null,
    dockOrder: 0,
    dockFlex: 1,
    ...clamped,
    zIndex: z,
    panels: [panelId],
    activePanelId: panelId,
  };

  return {
    ...state,
    nextZIndex: z + 1,
    groups: [
      ...state.groups.map((g) =>
        g.id === sourceGroupId ? { ...g, panels: remaining, activePanelId: nextActive } : g
      ),
      newGroup,
    ],
  };
}

export function dockPanel(state, sourceGroupId, panelId, targetGroupId, zone, workspaceRect) {
  if (!sourceGroupId || !targetGroupId || sourceGroupId === targetGroupId) {
    return state;
  }
  const sourceGroup = state.groups.find((g) => g.id === sourceGroupId);
  const targetGroup = state.groups.find((g) => g.id === targetGroupId);
  if (!sourceGroup || !targetGroup || !sourceGroup.panels.includes(panelId)) {
    return state;
  }

  // Enforce max 3 panel groups/frames when splitting a multi-panel group into a new frame
  if (zone !== 'center' && sourceGroup.panels.length > 1 && state.groups.length >= MAX_PANEL_GROUPS) {
    return state;
  }

  const z = state.nextZIndex;
  const remainingSource = sourceGroup.panels.filter((id) => id !== panelId);
  let nextGroups = state.groups
    .map((g) => {
      if (g.id !== sourceGroupId) return g;
      if (remainingSource.length === 0) return null;
      return {
        ...g,
        panels: remainingSource,
        activePanelId: g.activePanelId === panelId ? remainingSource[0] : g.activePanelId,
      };
    })
    .filter(Boolean);

  if (zone === 'center') {
    nextGroups = nextGroups.map((g) => {
      if (g.id !== targetGroupId) return g;
      const mergedPanels = g.panels.includes(panelId) ? g.panels : [...g.panels, panelId];
      return {
        ...g,
        panels: mergedPanels,
        activePanelId: panelId,
        zIndex: z,
      };
    });
    return {
      ...state,
      nextZIndex: z + 1,
      groups: nextGroups,
    };
  }

  if (targetGroup.dockedSide === 'right') {
    const dockedRight = nextGroups
      .filter((g) => g.dockedSide === 'right')
      .sort((a, b) => a.dockOrder - b.dockOrder);
    const targetIdx = dockedRight.findIndex((g) => g.id === targetGroupId);
    const insertIdx = zone === 'top' ? Math.max(0, targetIdx) : targetIdx + 1;
    const newDockedGroup = {
      id: nextGroupId(),
      dockedSide: 'right',
      dockOrder: insertIdx,
      dockFlex: 1,
      x: 0,
      y: 0,
      width: state.dockWidth,
      height: PANEL_DEFS[panelId]?.defaultHeight || 280,
      zIndex: z,
      panels: [panelId],
      activePanelId: panelId,
    };
    const reordered = [...dockedRight];
    reordered.splice(insertIdx, 0, newDockedGroup);
    const orderMap = new Map(reordered.map((g, idx) => [g.id, idx]));
    const nonDocked = nextGroups.filter((g) => g.dockedSide !== 'right');
    return {
      ...state,
      nextZIndex: z + 1,
      groups: [
        ...nonDocked,
        ...reordered.map((g) => ({ ...g, dockOrder: orderMap.get(g.id) })),
      ],
    };
  }

  const targetH = targetGroup.height || 300;
  const halfH = Math.max(180, Math.round(targetH / 2));
  const newY = zone === 'top' ? targetGroup.y : targetGroup.y + halfH + 4;
  const shiftedTargetY = zone === 'top' ? targetGroup.y + halfH + 4 : targetGroup.y;
  const def = PANEL_DEFS[panelId] || PANEL_DEFS.properties;
  const newBounds = clampGroupBounds(
    {
      x: targetGroup.x,
      y: newY,
      width: targetGroup.width,
      height: halfH,
      minWidth: def.minWidth,
      minHeight: def.minHeight,
    },
    workspaceRect
  );
  const updatedTargetBounds = clampGroupBounds(
    {
      x: targetGroup.x,
      y: shiftedTargetY,
      width: targetGroup.width,
      height: halfH,
      minWidth: def.minWidth,
      minHeight: def.minHeight,
    },
    workspaceRect
  );

  const stackedGroup = {
    id: nextGroupId(),
    dockedSide: null,
    dockOrder: 0,
    dockFlex: 1,
    ...newBounds,
    zIndex: z,
    panels: [panelId],
    activePanelId: panelId,
  };

  return {
    ...state,
    nextZIndex: z + 1,
    groups: [
      ...nextGroups.map((g) =>
        g.id === targetGroupId ? { ...g, ...updatedTargetBounds } : g
      ),
      stackedGroup,
    ],
  };
}

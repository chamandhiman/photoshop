import { useRef, useState, useEffect, useCallback } from 'react';
import {
  Layers as LayersIcon,
  SlidersHorizontal,
  Clock,
  Image as ImageIcon,
  AlignLeft,
  Sparkles,
  Aperture,
  MoreVertical,
  X,
} from 'lucide-react';
import {
  PANEL_DEFS,
  activateTab,
  bringGroupToFront,
  closeGroup,
  closePanel,
  createInitialPanelManagerState,
  dockPanel,
  isPanelOpen,
  moveGroup,
  reorderTab,
  resizeGroup,
  togglePanel,
  undockPanel,
} from './panelManagerState';
import styles from './DockablePanelHost.module.css';

const TAB_ICONS = {
  character: null,
  paragraph: AlignLeft,
  effects: Sparkles,
  properties: SlidersHorizontal,
  layers: LayersIcon,
  history: Clock,
  channels: Aperture,
};

const TOOLBAR_ITEMS = [
  { id: 'layers', label: 'Layers', icon: LayersIcon },
  { id: 'properties', label: 'Properties', icon: SlidersHorizontal },
  { id: 'character', label: 'Character', isTextIcon: true },
  { id: 'paragraph', label: 'Paragraph', icon: AlignLeft },
  { id: 'effects', label: 'Effects', icon: Sparkles },
  { id: 'assets', label: 'Assets Library', icon: ImageIcon, isAssetsModal: true },
  { id: 'history', label: 'History', icon: Clock },
  { id: 'channels', label: 'Channels', icon: Aperture },
];

const RESIZE_DIRS = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

export function DockablePanelHost({
  hasImage = false,
  workspaceRef,
  panelState,
  setPanelState,
  renderPanelContent,
  isAssetsOpen = false,
  onToggleAssets,
  mobileOpenTab = null,
  onCloseMobilePanel,
  onSelectMobileTab,
}) {
  const groupRefs = useRef(new Map());
  const dragSessionRef = useRef(null);
  const resizeSessionRef = useRef(null);
  const dockSplitRef = useRef(null);
  const dockWidthResizeRef = useRef(null);

  const [dropTarget, setDropTarget] = useState(null);
  const [draggingPanelId, setDraggingPanelId] = useState(null);
  const [openMenuGroupId, setOpenMenuGroupId] = useState(null);
  const [mobileSheetSnap, setMobileSheetSnap] = useState('half'); // 'collapsed' | 'half' | 'expanded'
  const mobileSheetDragRef = useRef(null);

  const getWorkspaceRect = useCallback(() => {
    const el = workspaceRef?.current;
    if (!el) return { width: window.innerWidth - 50, height: window.innerHeight - 90, left: 50, top: 64 };
    const r = el.getBoundingClientRect();
    return { width: r.width, height: r.height, left: r.left, top: r.top };
  }, [workspaceRef]);

  const setGroupRef = useCallback((groupId, el) => {
    if (el) groupRefs.current.set(groupId, el);
    else groupRefs.current.delete(groupId);
  }, []);

  useEffect(() => {
    if (!openMenuGroupId) return;
    const handleDocDown = (e) => {
      if (!e.target.closest('[data-panel-options-menu="true"]')) {
        setOpenMenuGroupId(null);
      }
    };
    window.addEventListener('pointerdown', handleDocDown);
    return () => window.removeEventListener('pointerdown', handleDocDown);
  }, [openMenuGroupId]);

  const detectDropZone = useCallback(
    (clientX, clientY, sourceGroupId) => {
      const wsRect = getWorkspaceRect();
      for (const grp of panelState.groups) {
        if (grp.id === sourceGroupId) continue;
        const el = groupRefs.current.get(grp.id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
          const relY = (clientY - r.top) / Math.max(1, r.height);
          const zone = relY < 0.28 ? 'top' : relY > 0.72 ? 'bottom' : 'center';
          const indicatorTop =
            zone === 'top'
              ? r.top - wsRect.top
              : zone === 'bottom'
                ? r.top - wsRect.top + r.height * 0.5
                : r.top - wsRect.top;
          const indicatorHeight = zone === 'center' ? r.height : r.height * 0.5;
          return {
            targetGroupId: grp.id,
            zone,
            rect: {
              left: r.left - wsRect.left,
              top: indicatorTop,
              width: r.width,
              height: indicatorHeight,
            },
          };
        }
      }
      return null;
    },
    [getWorkspaceRect, panelState.groups]
  );

  useEffect(() => {
    const handlePointerMove = (e) => {
      const drag = dragSessionRef.current;
      if (drag) {
        const dx = e.clientX - drag.startClientX;
        const dy = e.clientY - drag.startClientY;
        if (!drag.active && Math.hypot(dx, dy) < 5) return;
        drag.active = true;
        setDraggingPanelId(drag.panelId);

        const ws = getWorkspaceRect();
        if (drag.isDocked) {
          const target = detectDropZone(e.clientX, e.clientY, drag.groupId);
          setDropTarget(target);
        } else {
          const el = groupRefs.current.get(drag.groupId);
          if (el) {
            const maxX = Math.max(0, ws.width - 42 - drag.origWidth);
            const maxY = Math.max(0, ws.height - drag.origHeight);
            const nextX = Math.max(0, Math.min(maxX, drag.origX + dx));
            const nextY = Math.max(0, Math.min(maxY, drag.origY + dy));
            el.style.left = `${nextX}px`;
            el.style.top = `${nextY}px`;
            drag.lastX = nextX;
            drag.lastY = nextY;
          }
          const target = detectDropZone(e.clientX, e.clientY, drag.groupId);
          setDropTarget(target);
        }
        return;
      }

      const res = resizeSessionRef.current;
      if (res) {
        const dx = e.clientX - res.startClientX;
        const dy = e.clientY - res.startClientY;
        const ws = getWorkspaceRect();
        const el = groupRefs.current.get(res.groupId);
        if (!el) return;

        let { origX: x, origY: y, origW: width, origH: height, dir, minW, minH } = res;
        if (dir.includes('e')) width = Math.max(minW, Math.min(ws.width - 42 - x, width + dx));
        if (dir.includes('s')) height = Math.max(minH, Math.min(ws.height - y, height + dy));
        if (dir.includes('w')) {
          const nextW = Math.max(minW, width - dx);
          const appliedDx = width - nextW;
          x = Math.max(0, x + appliedDx);
          width = nextW;
        }
        if (dir.includes('n')) {
          const nextH = Math.max(minH, height - dy);
          const appliedDy = height - nextH;
          y = Math.max(0, y + appliedDy);
          height = nextH;
        }
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
        el.style.width = `${width}px`;
        el.style.height = `${height}px`;
        res.lastBounds = { x, y, width, height };
        return;
      }

      const split = dockSplitRef.current;
      if (split) {
        const dy = e.clientY - split.startY;
        const deltaFlex = dy / Math.max(120, split.totalHeight);
        setPanelState((prev) => ({
          ...prev,
          groups: prev.groups.map((g) => {
            if (g.id === split.topId) {
              return { ...g, dockFlex: Math.max(0.35, split.topFlex + deltaFlex) };
            }
            if (g.id === split.bottomId) {
              return { ...g, dockFlex: Math.max(0.35, split.bottomFlex - deltaFlex) };
            }
            return g;
          }),
        }));
        return;
      }

      const wRes = dockWidthResizeRef.current;
      if (wRes) {
        const dx = wRes.startX - e.clientX;
        const nextW = Math.max(240, Math.min(520, wRes.origWidth + dx));
        setPanelState((prev) => ({ ...prev, dockWidth: nextW }));
      }
    };

    const handlePointerUp = (e) => {
      const drag = dragSessionRef.current;
      if (drag) {
        dragSessionRef.current = null;
        setDraggingPanelId(null);
        const ws = getWorkspaceRect();
        const target = drag.active ? detectDropZone(e.clientX, e.clientY, drag.groupId) : null;
        setDropTarget(null);

        if (drag.active) {
          if (target) {
            setPanelState((prev) =>
              dockPanel(prev, drag.groupId, drag.panelId, target.targetGroupId, target.zone, ws)
            );
          } else if (drag.isDocked) {
            const x = e.clientX - ws.left - 140;
            const y = e.clientY - ws.top - 16;
            setPanelState((prev) => undockPanel(prev, drag.groupId, drag.panelId, x, y, ws));
          } else if (typeof drag.lastX === 'number' && typeof drag.lastY === 'number') {
            setPanelState((prev) => moveGroup(prev, drag.groupId, drag.lastX, drag.lastY, ws));
          }
        }
      }

      const res = resizeSessionRef.current;
      if (res) {
        resizeSessionRef.current = null;
        const ws = getWorkspaceRect();
        if (res.lastBounds) {
          setPanelState((prev) => resizeGroup(prev, res.groupId, res.lastBounds, ws));
        }
      }

      dockSplitRef.current = null;
      dockWidthResizeRef.current = null;
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [detectDropZone, getWorkspaceRect, setPanelState]);

  const startHeaderDrag = (e, group, panelId) => {
    if (e.button !== 0) return;
    if (e.target.closest('button[data-no-drag="true"]')) return;
    e.preventDefault();
    setPanelState((prev) => bringGroupToFront(prev, group.id));
    dragSessionRef.current = {
      groupId: group.id,
      panelId: panelId || group.activePanelId,
      isDocked: group.dockedSide === 'right',
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: group.x || 0,
      origY: group.y || 0,
      origWidth: group.width || panelState.dockWidth,
      origHeight: group.height || 300,
      active: false,
      lastX: group.x,
      lastY: group.y,
    };
  };

  const startResize = (e, group, dir) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const def = PANEL_DEFS[group.activePanelId] || PANEL_DEFS.properties;
    setPanelState((prev) => bringGroupToFront(prev, group.id));
    resizeSessionRef.current = {
      groupId: group.id,
      dir,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: group.x,
      origY: group.y,
      origW: group.width,
      origH: group.height,
      minW: def.minWidth,
      minH: def.minHeight,
      lastBounds: null,
    };
  };

  const dockedGroups = panelState.groups
    .filter((g) => g.dockedSide === 'right')
    .sort((a, b) => a.dockOrder - b.dockOrder);

  const floatingGroups = panelState.groups
    .filter((g) => g.dockedSide !== 'right')
    .sort((a, b) => a.zIndex - b.zIndex);

  const renderGroupHeader = (group) => {
    const isMenuOpen = openMenuGroupId === group.id;
    return (
      <div
        className={styles.panelHeader}
        onPointerDown={(e) => startHeaderDrag(e, group, group.activePanelId)}
        data-testid={`panel-header-${group.activePanelId}`}
      >
        <div className={styles.tabsList} role="tablist">
          {group.panels.map((pid, idx) => {
            const def = PANEL_DEFS[pid] || { title: pid };
            const isActive = group.activePanelId === pid;
            const TabIcon = TAB_ICONS[pid];
            return (
              <button
                key={pid}
                type="button"
                role="tab"
                aria-selected={isActive}
                draggable
                className={`${styles.panelTab} ${isActive ? styles.panelTabActive : ''}`}
                onClick={() => setPanelState((prev) => activateTab(prev, group.id, pid))}
                onDragStart={(e) => {
                  e.dataTransfer.setData(
                    'application/x-ps-tab',
                    JSON.stringify({ groupId: group.id, panelId: pid, index: idx })
                  );
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragOver={(e) => {
                  if (e.dataTransfer.types.includes('application/x-ps-tab')) {
                    e.preventDefault();
                  }
                }}
                onDrop={(e) => {
                  const raw = e.dataTransfer.getData('application/x-ps-tab');
                  if (!raw) return;
                  e.preventDefault();
                  try {
                    const data = JSON.parse(raw);
                    if (data.groupId === group.id) {
                      setPanelState((prev) => reorderTab(prev, group.id, data.index, idx));
                    } else {
                      const ws = getWorkspaceRect();
                      setPanelState((prev) =>
                        dockPanel(prev, data.groupId, data.panelId, group.id, 'center', ws)
                      );
                    }
                  } catch {
                    // ignore malformed drag payload
                  }
                }}
                data-testid={`panel-tab-${pid}`}
              >
                {TabIcon ? (
                  <TabIcon size={12} className={styles.tabIcon} aria-hidden="true" />
                ) : (
                  <span className={styles.tabTextGlyph} aria-hidden="true">
                    T
                  </span>
                )}
                <span>{def.title}</span>
              </button>
            );
          })}
        </div>

        <div className={styles.headerControls} data-panel-options-menu="true">
          <button
            type="button"
            data-no-drag="true"
            className={styles.panelIconBtn}
            onClick={(e) => {
              e.stopPropagation();
              setOpenMenuGroupId((prev) => (prev === group.id ? null : group.id));
            }}
            title="Panel Options"
            aria-label="Panel options"
            aria-expanded={isMenuOpen}
            data-testid={`panel-options-${group.id}`}
          >
            <MoreVertical size={13} />
          </button>

          <button
            type="button"
            data-no-drag="true"
            className={styles.panelCloseBtn}
            onClick={(e) => {
              e.stopPropagation();
              setPanelState((prev) => closePanel(prev, group.activePanelId));
            }}
            title={`Close ${PANEL_DEFS[group.activePanelId]?.title || 'panel'}`}
            aria-label={`Close ${PANEL_DEFS[group.activePanelId]?.title || 'panel'}`}
            data-testid={`panel-close-${group.activePanelId}`}
          >
            <X size={13} />
          </button>

          {isMenuOpen && (
            <div className={styles.optionsMenu} role="menu" data-testid={`panel-options-menu-${group.id}`}>
              <button
                type="button"
                role="menuitem"
                className={styles.optionsMenuItem}
                onClick={() => {
                  setOpenMenuGroupId(null);
                  setPanelState((prev) => closePanel(prev, group.activePanelId));
                }}
              >
                Close {PANEL_DEFS[group.activePanelId]?.title || 'Tab'}
              </button>
              <button
                type="button"
                role="menuitem"
                className={styles.optionsMenuItem}
                onClick={() => {
                  setOpenMenuGroupId(null);
                  setPanelState((prev) => closeGroup(prev, group.id));
                }}
              >
                Close Tab Group
              </button>
              <button
                type="button"
                role="menuitem"
                className={styles.optionsMenuItem}
                onClick={() => {
                  setOpenMenuGroupId(null);
                  setPanelState(createInitialPanelManagerState());
                }}
              >
                Reset Panel Layout
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* 1. Docked Right Column */}
      {hasImage && dockedGroups.length > 0 && (
        <aside
          className={styles.dockedColumn}
          style={{ width: `${panelState.dockWidth}px` }}
          aria-label="Docked Panels"
          data-testid="docked-panels-column"
        >
          <div
            className={styles.dockLeftResizeHandle}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.preventDefault();
              dockWidthResizeRef.current = {
                startX: e.clientX,
                origWidth: panelState.dockWidth,
              };
            }}
            title="Resize docked column"
          />

          {dockedGroups.map((group, idx) => (
            <div
              key={group.id}
              className={styles.dockedGroupWrap}
              style={{ flex: group.dockFlex || 1 }}
            >
              <div
                ref={(el) => setGroupRef(group.id, el)}
                className={`${styles.panelShell} ${styles.dockedPanelShell} ${
                  draggingPanelId && group.panels.includes(draggingPanelId) ? styles.panelDragging : ''
                }`}
                onPointerDown={() => setPanelState((prev) => bringGroupToFront(prev, group.id))}
                data-testid={`docked-panel-group-${group.id}`}
              >
                {renderGroupHeader(group)}
                <div className={styles.panelBody}>
                  {renderPanelContent(group.activePanelId)}
                </div>
              </div>

              {idx < dockedGroups.length - 1 && (
                <div
                  className={styles.dockVerticalSplitter}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    e.preventDefault();
                    const nextGroup = dockedGroups[idx + 1];
                    const ws = getWorkspaceRect();
                    dockSplitRef.current = {
                      topId: group.id,
                      bottomId: nextGroup.id,
                      topFlex: group.dockFlex || 1,
                      bottomFlex: nextGroup.dockFlex || 1,
                      startY: e.clientY,
                      totalHeight: ws.height / dockedGroups.length,
                    };
                  }}
                  title="Resize stacked panels"
                />
              )}
            </div>
          ))}
        </aside>
      )}

      {/* 2. Far-Right Vertical Workspace Toolbar Rail */}
      {hasImage && (
        <nav
          className={styles.workspaceToolbarRail}
          aria-label="Workspace Panels"
          data-testid="workspace-panel-toolbar"
        >
          {TOOLBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const isMobileView = typeof window !== 'undefined' && window.innerWidth < 768;
            const open = item.isAssetsModal
              ? isAssetsOpen
              : isMobileView
                ? mobileOpenTab === item.id
                : isPanelOpen(panelState, item.id);
            const mobilePriority = ['layers', 'properties', 'effects', 'assets', 'history'].includes(
              item.id
            );
            return (
              <button
                key={item.id}
                type="button"
                className={`${styles.railBtn} ${open ? styles.railBtnActive : ''} ${
                  !mobilePriority ? styles.railBtnDesktopOnly : ''
                }`}
                onClick={() => {
                  if (item.isAssetsModal) {
                    onToggleAssets?.();
                    return;
                  }
                  if (typeof window !== 'undefined' && window.innerWidth < 768 && onSelectMobileTab) {
                    onSelectMobileTab(mobileOpenTab === item.id ? null : item.id);
                    return;
                  }
                  const ws = getWorkspaceRect();
                  setPanelState((prev) => togglePanel(prev, item.id, ws));
                }}
                title={item.label}
                aria-label={item.label}
                aria-pressed={open}
                data-testid={`toolbar-panel-${item.id}`}
              >
                {item.isTextIcon ? (
                  <span className={styles.textToolGlyph}>Tt</span>
                ) : (
                  <Icon size={17} />
                )}
              </button>
            );
          })}
        </nav>
      )}

      {/* 3. Floating Panels Overlay */}
      {hasImage && (
        <div className={styles.floatingOverlay} aria-live="off">
          {floatingGroups.map((group) => (
            <section
              key={group.id}
              ref={(el) => setGroupRef(group.id, el)}
              className={`${styles.panelShell} ${styles.floatingPanelShell}`}
              style={{
                left: `${group.x}px`,
                top: `${group.y}px`,
                width: `${group.width}px`,
                height: `${group.height}px`,
                zIndex: group.zIndex,
              }}
              onPointerDown={() => setPanelState((prev) => bringGroupToFront(prev, group.id))}
              aria-label={PANEL_DEFS[group.activePanelId]?.title || 'Floating Panel'}
              data-testid={`floating-panel-${group.activePanelId}`}
            >
              {renderGroupHeader(group)}
              <div className={styles.panelBody}>
                {renderPanelContent(group.activePanelId)}
              </div>

              {RESIZE_DIRS.map((dir) => (
                <div
                  key={dir}
                  className={`${styles.resizeHandle} ${styles[`resize_${dir}`]}`}
                  onPointerDown={(e) => startResize(e, group, dir)}
                  data-testid={`resize-${group.activePanelId}-${dir}`}
                />
              ))}
            </section>
          ))}

          {dropTarget && (
            <div
              className={styles.dockDropIndicator}
              style={{
                left: `${dropTarget.rect.left}px`,
                top: `${dropTarget.rect.top}px`,
                width: `${dropTarget.rect.width}px`,
                height: `${dropTarget.rect.height}px`,
              }}
              data-testid="dock-drop-indicator"
            >
              <span className={styles.dockDropLabel}>
                {dropTarget.zone === 'center'
                  ? 'Dock as Tab'
                  : dropTarget.zone === 'top'
                    ? 'Stack Above'
                    : 'Stack Below'}
              </span>
            </div>
          )}
        </div>
      )}

      {/* 4. Mobile Draggable Bottom Sheet (< 768px) */}
      {hasImage && mobileOpenTab && (
        <aside
          className={`${styles.mobileDrawer} ${
            mobileSheetSnap === 'expanded'
              ? styles.mobileSheetExpanded
              : mobileSheetSnap === 'collapsed'
                ? styles.mobileSheetCollapsed
                : styles.mobileSheetHalf
          }`}
          aria-label="Mobile Panel Drawer"
          data-testid="mobile-panel-drawer"
        >
          <div
            className={styles.mobileSheetDragHandle}
            role="button"
            tabIndex={0}
            aria-label="Resize panel sheet"
            data-testid="mobile-sheet-drag-handle"
            onPointerDown={(e) => {
              mobileSheetDragRef.current = { startY: e.clientY, moved: false };
            }}
            onPointerMove={(e) => {
              if (!mobileSheetDragRef.current) return;
              const dy = e.clientY - mobileSheetDragRef.current.startY;
              if (Math.abs(dy) > 22) {
                mobileSheetDragRef.current.moved = true;
                if (dy < -22) {
                  setMobileSheetSnap((prev) => (prev === 'collapsed' ? 'half' : 'expanded'));
                } else {
                  setMobileSheetSnap((prev) => (prev === 'expanded' ? 'half' : 'collapsed'));
                }
                mobileSheetDragRef.current = null;
              }
            }}
            onPointerUp={() => {
              if (mobileSheetDragRef.current && !mobileSheetDragRef.current.moved) {
                setMobileSheetSnap((prev) =>
                  prev === 'half' ? 'expanded' : prev === 'expanded' ? 'collapsed' : 'half'
                );
              }
              mobileSheetDragRef.current = null;
            }}
          >
            <span className={styles.mobileSheetHandlePill} />
          </div>

          <div className={styles.mobileDrawerHeader}>
            <div className={styles.tabsList}>
              {TOOLBAR_ITEMS.filter((item) => !item.isAssetsModal).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`${styles.panelTab} ${mobileOpenTab === item.id ? styles.panelTabActive : ''}`}
                  onClick={() => onSelectMobileTab?.(item.id)}
                >
                  <span>{PANEL_DEFS[item.id]?.shortTitle || item.label}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              className={styles.panelCloseBtn}
              onClick={onCloseMobilePanel}
              aria-label="Close Panel"
              data-testid="btn-close-mobile-panel"
            >
              <X size={15} />
            </button>
          </div>
          <div className={styles.panelBody}>
            {renderPanelContent(mobileOpenTab)}
          </div>
        </aside>
      )}
    </>
  );
}

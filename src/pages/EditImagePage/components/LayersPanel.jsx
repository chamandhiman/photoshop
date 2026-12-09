import { useState, useRef, useEffect } from 'react';
import { BLEND_MODE_GROUPS } from '../utils/layerEffectsCompositor';
import {
  Layers as LayersIcon,
  Copy,
  Trash2,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  GripVertical,
  Plus,
  ArrowUp,
  ArrowDown,
  ChevronsUp,
  ChevronsDown,
  Edit2,
  Layers,
  MoreVertical,
  Sliders,
  Sparkles,
  CornerDownRight,
  SquareDashedBottomCode,
  SquareCode,
  Folder,
  FolderPlus,
  FolderOpen,
  FolderMinus,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import styles from './LayersPanel.module.css';
import {
  buildPolygonGeometry,
  buildStarGeometry,
  buildArrowGeometry,
  getLineEndpointsInLayer,
  getCustomShapePreset,
  scaleNormalizedSvgPath,
} from '../utils/shapeGeometry';

/**
 * Photoshop-Style Add New Layer Icon
 * Turned-corner sheet with plus symbol
 */
function PhotoshopNewLayerIcon({ size = 15, className }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="12" y1="12" x2="12" y2="18" />
      <line x1="9" y1="15" x2="15" y2="15" />
    </svg>
  );
}

/**
 * 3D-Stacked Isometric Layers Icon matching the mockup
 */
function IsometricLayersIcon({ size = 48, className }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M24 7L41 16.5L24 26L7 16.5L24 7Z"
        stroke="#94A3B8"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7 23.5L24 33L41 23.5"
        stroke="#94A3B8"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7 30.5L24 40L41 30.5"
        stroke="#94A3B8"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LayersPanel({
  hasImage = false,
  layers = [],
  selectedLayerId,
  selectedLayerIds = [],
  onSelectLayers,
  onSelectLayer,
  onUpdateLayer,
  activeMaskLayerId = null,
  onSelectMaskTarget,
  onAddBlankLayer,
  onAddBlankLayerAbove,
  onAddBlankLayerBelow,
  onAddGroup,
  onGroupSelected,
  onUngroup,
  onToggleGroupExpand,
  onExpandAllGroups,
  onCollapseAllGroups,
  onDuplicateLayer,
  onDuplicateLayers,
  onDuplicateInto,
  onDeleteLayer,
  onDeleteLayers,
  onMoveLayer,
  onMoveLayers,
  onBringToFront,
  onSendToBack,
  onToggleLock,
  onToggleHide,
  onRenameLayer,
  onReorderLayers,
  onOpenBlendingOptions,
  onToggleClippingMask,
  onAddLayerMask,
  onDeleteLayerMask,
  onMergeLayers,
  onFreeTransform,
  onRasterizeLayer,
  onConvertToSmartObject,
  sourceDocId = null,
  onTransferLayer = null,
}) {
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [draggedIdx, setDraggedIdx] = useState(null);
  const [dragOverIdx, setDragOverIdx] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const [lastClickedLayerId, setLastClickedLayerId] = useState(null);
  const touchStartRef = useRef(null);

  // Deduplicated active selection validated against existing layers
  const validLayerIds = new Set((layers || []).map((l) => l.id));
  const rawSelectedIds =
    selectedLayerIds.length > 0
      ? selectedLayerIds
      : selectedLayerId
        ? [selectedLayerId]
        : [];
  const activeSelectedIds = Array.from(new Set(rawSelectedIds)).filter((id) =>
    validLayerIds.has(id)
  );

  // Hierarchy & group helpers
  const isHiddenByCollapsedGroup = (l) => {
    let curPid = l.parentId;
    while (curPid) {
      const parent = layers.find((item) => item.id === curPid);
      if (parent && parent.expanded === false) return true;
      curPid = parent?.parentId;
    }
    return false;
  };

  const visibleEntries = [...layers]
    .map((layer, index) => ({ layer, index }))
    .reverse()
    .filter(({ layer }) => !isHiddenByCollapsedGroup(layer));

  const getLayerDepth = (l) => {
    let depth = 0;
    let curPid = l.parentId;
    while (curPid) {
      depth++;
      const parent = layers.find((item) => item.id === curPid);
      curPid = parent?.parentId;
    }
    return depth;
  };

  // Close context menu on Escape or outside click
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') setContextMenu(null);
    }
    if (contextMenu) {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [contextMenu]);

  const handleStartRename = (layer) => {
    setRenamingId(layer.id);
    setRenameValue(layer.name || (layer.type === 'text' ? 'Text Layer' : 'Layer'));
  };

  const handleCommitRename = (id) => {
    if (renameValue.trim()) {
      onRenameLayer(id, renameValue.trim());
    }
    setRenamingId(null);
  };

  const handleRowClick = (e, layer) => {
    e.stopPropagation();

    if (e.ctrlKey || e.metaKey) {
      // Toggle individual layer in multi-selection
      const exists = activeSelectedIds.includes(layer.id);
      const next = exists
        ? activeSelectedIds.filter((id) => id !== layer.id)
        : Array.from(new Set([...activeSelectedIds, layer.id]));
      onSelectLayers?.(next);
      setLastClickedLayerId(layer.id);
    } else if (e.shiftKey && lastClickedLayerId) {
      // Range selection across visible rows in panel display order
      const anchorVisIdx = visibleEntries.findIndex((item) => item.layer.id === lastClickedLayerId);
      const targetVisIdx = visibleEntries.findIndex((item) => item.layer.id === layer.id);
      if (anchorVisIdx !== -1 && targetVisIdx !== -1) {
        const start = Math.min(anchorVisIdx, targetVisIdx);
        const end = Math.max(anchorVisIdx, targetVisIdx);
        const rangeIds = visibleEntries.slice(start, end + 1).map((item) => item.layer.id);
        onSelectLayers?.(rangeIds);
      } else {
        onSelectLayers?.([layer.id]);
        onSelectLayer?.(layer.id);
        setLastClickedLayerId(layer.id);
      }
    } else {
      // Single selection
      onSelectMaskTarget?.(null);
      if (onSelectLayers) {
        onSelectLayers([layer.id]);
      } else {
        onSelectLayer?.(layer.id);
      }
      setLastClickedLayerId(layer.id);
    }
  };

  const handleOpenMenu = (e, layer) => {
    e.preventDefault();
    e.stopPropagation();
    if (!activeSelectedIds.includes(layer.id)) {
      onSelectLayers?.([layer.id]);
      onSelectLayer?.(layer.id);
    }

    const isContextMenu = e.type === 'contextmenu';
    const rect = e.currentTarget?.getBoundingClientRect?.();
    const viewportW = window.innerWidth || document.documentElement.clientWidth || 1024;
    const viewportH = window.innerHeight || document.documentElement.clientHeight || 768;

    const menuW = 215;
    const margin = 8;

    // Horizontal placement: clamp within visible viewport
    let x = isContextMenu || !rect ? (e.clientX || 200) : (rect.right - menuW);
    if (x + menuW > viewportW - margin) {
      x = viewportW - menuW - margin;
    }
    if (x < margin) {
      x = margin;
    }

    // Vertical placement: calculate available viewport space
    const triggerBottom = isContextMenu ? (e.clientY || 200) : (rect ? rect.bottom : 200);
    const triggerTop = isContextMenu ? (e.clientY || 200) : (rect ? rect.top : 200);

    const spaceBelow = viewportH - triggerBottom - margin;
    const spaceAbove = triggerTop - margin;
    const idealMaxHeight = 320;

    const menuStyle = {
      left: `${Math.round(x)}px`,
    };

    // If insufficient space below (< 220px) and more space above, open upward
    if (spaceBelow < 220 && spaceAbove > spaceBelow) {
      const maxHeight = Math.min(idealMaxHeight, Math.max(120, Math.floor(spaceAbove - 4)));
      menuStyle.bottom = `${Math.round(viewportH - triggerTop + 4)}px`;
      menuStyle.maxHeight = `${maxHeight}px`;
    } else {
      // Otherwise open downward
      const maxHeight = Math.min(idealMaxHeight, Math.max(120, Math.floor(spaceBelow - 4)));
      menuStyle.top = `${Math.round(triggerBottom + 4)}px`;
      menuStyle.maxHeight = `${maxHeight}px`;
    }

    setContextMenu({
      style: menuStyle,
      x: Math.round(x),
      y: Math.round(triggerBottom + 4),
      layer,
    });
  };

  const selectedIdx = layers.findIndex((l) => l.id === selectedLayerId);
  const canMoveUp = selectedIdx !== -1 && selectedIdx < layers.length - 1;
  const canMoveDown = selectedIdx !== -1 && selectedIdx > 0;

  const currentActiveId =
    selectedLayerId && activeSelectedIds.includes(selectedLayerId)
      ? selectedLayerId
      : activeSelectedIds[activeSelectedIds.length - 1];
  const currentActiveLayer = layers.find((l) => l.id === currentActiveId);

  const hasLayerStyles = (l) => {
    if (!l?.styles) return false;
    return Boolean(
      l.styles.dropShadow?.enabled ||
      l.styles.innerShadow?.enabled ||
      l.styles.outerGlow?.enabled ||
      l.styles.innerGlow?.enabled ||
      l.styles.stroke?.enabled ||
      l.styles.colorOverlay?.enabled ||
      l.styles.gradientOverlay?.enabled ||
      l.styles.patternOverlay?.enabled ||
      l.styles.bevelEmboss?.enabled ||
      l.styles.satin?.enabled
    );
  };

  return (
    <div className={styles.layersContainer} data-testid="layers-panel">
      {/* 1. Header Bar: Title + Count Badge */}
      <div
        className={styles.headerRow}
        style={!hasImage ? { display: 'none' } : undefined}
      >
        <div className={styles.titleWithBadge}>
          <LayersIcon size={16} className={styles.layersHeaderIcon} />
          <span className={styles.panelTitle} data-testid="layers-panel-title">
            Layers
          </span>
          <span className={styles.panelCountBadge} data-testid="layers-count-badge">
            {layers.length}
          </span>
          {activeSelectedIds.length > 0 && (
            <span
              className={styles.selectedCountBadge}
              data-testid="selected-layers-count"
              title={`${activeSelectedIds.length} selected`}
            >
              {activeSelectedIds.length} selected
            </span>
          )}
        </div>
      </div>

      {/* 2. Photoshop-style Blending & Opacity Controls Bar */}
      {hasImage && layers.length > 0 && (
        <div className={styles.blendingBar} data-testid="layers-blending-bar">
          <div className={styles.blendSelectRow}>
            <select
              value={currentActiveLayer?.blendMode || 'normal'}
              onChange={(e) => {
                if (currentActiveLayer) {
                  onUpdateLayer?.(currentActiveLayer.id, { blendMode: e.target.value });
                }
              }}
              disabled={!currentActiveLayer}
              className={styles.layerBlendSelect}
              data-testid="layer-panel-blend-select"
              title="Layer Blend Mode"
            >
              {BLEND_MODE_GROUPS.map((g) => (
                <optgroup key={g.group} label={g.group}>
                  {g.modes.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>

            <div className={styles.opacityInputWrap} title="Layer Opacity">
              <span className={styles.opacityLabel}>Opacity:</span>
              <input
                type="number"
                min="0"
                max="100"
                value={currentActiveLayer?.opacity ?? 100}
                onChange={(e) => {
                  if (currentActiveLayer) {
                    const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                    onUpdateLayer?.(currentActiveLayer.id, { opacity: val });
                  }
                }}
                disabled={!currentActiveLayer}
                className={styles.opacityNumberInput}
                data-testid="layer-panel-opacity-input"
              />
              <span className={styles.percentSymbol}>%</span>
            </div>
          </div>

          <div className={styles.fillOpacityRow}>
            <button
              type="button"
              className={styles.fxQuickBtn}
              onClick={() => currentActiveLayer && onOpenBlendingOptions?.(currentActiveLayer)}
              disabled={!currentActiveLayer}
              title="Add layer style / Blending Options..."
              data-testid="layer-panel-fx-btn"
            >
              <span className={styles.fxText}>fx</span>
            </button>

            <div className={styles.opacityInputWrap} title="Fill Opacity (affects content only, preserving layer styles)">
              <span className={styles.opacityLabel}>Fill:</span>
              <input
                type="number"
                min="0"
                max="100"
                value={currentActiveLayer?.fillOpacity ?? 100}
                onChange={(e) => {
                  if (currentActiveLayer) {
                    const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                    onUpdateLayer?.(currentActiveLayer.id, { fillOpacity: val });
                  }
                }}
                disabled={!currentActiveLayer}
                className={styles.opacityNumberInput}
                data-testid="layer-panel-fill-opacity-input"
              />
              <span className={styles.percentSymbol}>%</span>
            </div>
          </div>
        </div>
      )}

      {/* 2. Interactive Layers Stack List (Reversed: top layer at top) */}
      <div
        className={styles.layersList}
        data-testid="layers-list"
        onDragOver={(e) => e.stopPropagation()}
        onDrop={(e) => e.stopPropagation()}
      >
        {layers.length === 0 ? (
          <div className={styles.emptyLayersState} data-testid="layers-empty">
            <IsometricLayersIcon size={48} className={styles.emptyLayersIcon} />
            <p className={styles.emptyLayersTitle}>No layers yet</p>
            <span className={styles.emptyLayersSubtext}>
              Create a new layer or open an image to get started.
            </span>
          </div>
        ) : (
          visibleEntries.map(({ layer, index }) => {
            const isSelected = activeSelectedIds.includes(layer.id);
            const isRenaming = renamingId === layer.id;
            const isClipped = Boolean(layer.clippingMask);
            const hasMask = Boolean(layer.mask);
            const isEditingMask = activeMaskLayerId === layer.id;
            const isGroup = layer.type === 'group';
            const depth = getLayerDepth(layer);
            const childCount = isGroup
              ? layers.filter((l) => l.parentId === layer.id).length
              : 0;

            return (
              <div
                key={layer.id}
                data-testid={`layer-row-${layer.id}`}
                data-layer-id={layer.id}
                data-layer-type={layer.type || 'layer'}
                data-layer-selected={isSelected ? 'true' : 'false'}
                data-layer-hidden={layer.hidden ? 'true' : 'false'}
                data-layer-locked={layer.locked ? 'true' : 'false'}
                data-layer-clipped={isClipped ? 'true' : 'false'}
                data-layer-depth={depth}
                data-is-group-child={depth > 0 ? 'true' : 'false'}
                className={`${styles.layerRow} ${isGroup ? styles.groupRow : ''} ${depth > 0 ? styles.groupChildRow : ''} ${isSelected ? styles.layerRowSelected : ''
                  } ${layer.hidden ? styles.layerRowHidden : ''} ${layer.locked ? styles.layerRowLocked : ''
                  } ${isClipped ? styles.clippedRow : ''} ${dragOverIdx === index ? styles.layerRowDragOver : ''
                  }`}
                style={{
                  paddingLeft: depth > 0 ? `${10 + depth * 18}px` : undefined,
                }}
                draggable={!layer.locked}
                onDragStart={(e) => {
                  e.stopPropagation();
                  const isMulti = selectedLayerIds.length > 1 && selectedLayerIds.includes(layer.id);
                  const draggedLayers = isMulti
                    ? layers.filter((l) => selectedLayerIds.includes(l.id))
                    : [layer];
                  if (typeof window !== 'undefined') {
                    window.__isInternalLayerDrag = true;
                    window.__draggedLayerPayload = {
                      sourceDocId,
                      layer: JSON.parse(JSON.stringify(layer)),
                      layers: JSON.parse(JSON.stringify(draggedLayers)),
                    };
                  }
                  e.dataTransfer.effectAllowed = 'copyMove';
                  e.dataTransfer.setData('text/plain', String(index));
                  e.dataTransfer.setData(
                    'application/x-image-convert-layer',
                    JSON.stringify({
                      sourceDocId,
                      layer: JSON.parse(JSON.stringify(layer)),
                      layers: JSON.parse(JSON.stringify(draggedLayers)),
                    })
                  );
                  setDraggedIdx(index);
                }}
                onDragEnd={(e) => {
                  e.stopPropagation();
                  if (typeof window !== 'undefined') {
                    window.__isInternalLayerDrag = false;
                    window.__draggedLayerPayload = null;
                  }
                  setDraggedIdx(null);
                  setDragOverIdx(null);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverIdx !== index) setDragOverIdx(index);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const draggedPayload =
                    typeof window !== 'undefined' && window.__draggedLayerPayload
                      ? window.__draggedLayerPayload
                      : null;

                  // If dropped from another document
                  if (
                    draggedPayload &&
                    draggedPayload.layer &&
                    draggedPayload.sourceDocId &&
                    draggedPayload.sourceDocId !== sourceDocId
                  ) {
                    onTransferLayer?.(draggedPayload.layer, index);
                    if (typeof window !== 'undefined') {
                      window.__isInternalLayerDrag = false;
                      window.__draggedLayerPayload = null;
                    }
                    setDraggedIdx(null);
                    setDragOverIdx(null);
                    return;
                  }

                  if (typeof window !== 'undefined') {
                    window.__isInternalLayerDrag = false;
                    window.__draggedLayerPayload = null;
                  }
                  const raw = e.dataTransfer.getData('text/plain');
                  const src = raw !== '' ? parseInt(raw, 10) : draggedIdx;
                  if (src !== null && !isNaN(src) && src !== index) {
                    const srcLayer = layers[src];
                    let targetParentId = layer.parentId || null;
                    if (layer.type === 'group' && srcLayer && srcLayer.id !== layer.id) {
                      targetParentId = layer.id;
                    }
                    onReorderLayers(src, index, targetParentId);
                  }
                  setDraggedIdx(null);
                  setDragOverIdx(null);
                }}
                onClick={(e) => handleRowClick(e, layer)}
                onContextMenu={(e) => handleOpenMenu(e, layer)}
              >
                {/* Indented child guide elbow */}
                {depth > 0 && !isClipped && (
                  <span
                    style={{
                      fontSize: '11px',
                      color: '#94a3b8',
                      marginRight: '-4px',
                      userSelect: 'none',
                    }}
                  >
                    ↳
                  </span>
                )}

                {/* Clipping Mask Downward Elbow Arrow Indicator */}
                {isClipped && (
                  <span className={styles.clippingArrow} data-testid="clipping-mask-arrow" title="Clipped to layer below">
                    ↳
                  </span>
                )}

                {/* Drag Handle */}
                <div
                  className={styles.dragHandle}
                  title="Drag to reorder"
                  onClick={(e) => {
                    if (!layer.locked) e.stopPropagation();
                  }}
                  onDoubleClick={(e) => e.stopPropagation()}
                  onTouchStart={(e) => {
                    if (layer.locked) return;
                    touchStartRef.current = {
                      startIndex: index,
                      startY: e.touches[0].clientY,
                    };
                  }}
                  onTouchMove={(e) => {
                    if (!touchStartRef.current) return;
                    const deltaY = e.touches[0].clientY - touchStartRef.current.startY;
                    const offsetIndex = Math.round(deltaY / 44);
                    const targetIndex = Math.max(
                      0,
                      Math.min(layers.length - 1, touchStartRef.current.startIndex - offsetIndex)
                    );
                    setDragOverIdx(targetIndex);
                  }}
                  onTouchEnd={() => {
                    if (touchStartRef.current && dragOverIdx !== null) {
                      onReorderLayers(touchStartRef.current.startIndex, dragOverIdx);
                    }
                    touchStartRef.current = null;
                    setDragOverIdx(null);
                  }}
                >
                  <GripVertical size={14} />
                </div>

                {/* Expand/Collapse Chevron Button (For Group Folders) */}
                {isGroup && (
                  <button
                    type="button"
                    className={styles.groupExpandBtn}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onToggleGroupExpand) {
                        onToggleGroupExpand(layer.id);
                      } else {
                        onUpdateLayer(layer.id, { expanded: layer.expanded === false ? true : false });
                      }
                    }}
                    onDoubleClick={(e) => e.stopPropagation()}
                    title={layer.expanded === false ? 'Expand Group' : 'Collapse Group'}
                    aria-label={layer.expanded === false ? 'Expand Group' : 'Collapse Group'}
                    data-testid={`group-expand-btn-${layer.id}`}
                  >
                    {layer.expanded === false ? (
                      <ChevronRight size={14} />
                    ) : (
                      <ChevronDown size={14} />
                    )}
                  </button>
                )}

                {/* Group Folder Icon */}
                {isGroup && (
                  <div
                    className={styles.groupFolderIcon}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRowClick(e, layer);
                    }}
                    onDoubleClick={(e) => e.stopPropagation()}
                    data-testid="group-folder-icon"
                  >
                    {layer.expanded === false ? (
                      <Folder size={17} style={{ color: '#b8b8b8' }} />
                    ) : (
                      <FolderOpen size={17} style={{ color: '#b8b8b8' }} />
                    )}
                  </div>
                )}

                {/* Visibility Toggle */}
                <button
                  type="button"
                  className={styles.iconToggleBtn}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleHide(layer.id);
                  }}
                  onDoubleClick={(e) => e.stopPropagation()}
                  title={layer.hidden ? (isGroup ? 'Show Group' : 'Show Layer') : (isGroup ? 'Hide Group' : 'Hide Layer')}
                  aria-label="Toggle Visibility"
                  data-testid={`layer-eye-${layer.id}`}
                >
                  {layer.hidden ? (
                    <EyeOff size={15} className={styles.dimIcon} />
                  ) : (
                    <Eye size={15} className={styles.activeIcon} />
                  )}
                </button>

                {/* Non-Group Layer Checkerboard Thumbnail with Content Preview */}
                {!isGroup && (
                  <div
                    className={`${styles.layerThumbnail} ${layer.type === 'text' ? styles.textLayerThumb : ''} ${!isEditingMask ? styles.thumbSelectedTarget : ''
                      }`}
                    draggable={false}
                    onDragStart={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectMaskTarget?.(null);
                      handleRowClick(e, layer);
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      onSelectMaskTarget?.(null);
                      onSelectLayers?.([layer.id]);
                      setLastClickedLayerId(layer.id);
                      onOpenBlendingOptions?.(layer);
                    }}
                    title="Double-click to open Layer Style / Blending Options"
                    data-testid={`layer-thumb-${layer.id}`}
                  >
                    {layer.type === 'text' ? (
                      <span className={styles.textBadgeIcon} data-testid={`layer-text-icon-${layer.id}`}>T</span>
                    ) : layer.dataUrl ? (
                      <img
                        src={layer.dataUrl}
                        alt={layer.name || 'Image'}
                        draggable={false}
                        className={styles.layerThumbImg}
                      />
                    ) : layer.type === 'image' || layer.type === 'blank' ? (
                      <div className={styles.blankLayerThumb} />
                    ) : layer.type === 'shape' ? (() => {
                      const thumbBg = layer.styles?.colorOverlay?.enabled
                        ? layer.styles.colorOverlay.color
                        : layer.styles?.gradientOverlay?.enabled
                          ? `linear-gradient(${layer.styles.gradientOverlay.angle ?? 90}deg, ${layer.styles.gradientOverlay.color1 || '#333333'}, ${layer.styles.gradientOverlay.color2 || '#888888'})`
                          : (layer.fillColor && layer.fillColor !== 'transparent' ? layer.fillColor : 'transparent');
                      const thumbFillSolid =
                        layer.styles?.colorOverlay?.enabled
                          ? layer.styles.colorOverlay.color
                          : (layer.fillColor && layer.fillColor !== 'transparent' ? layer.fillColor : '#c4b5fd');
                      const thumbStroke = layer.styles?.stroke?.enabled
                        ? layer.styles.stroke.color
                        : (layer.strokeColor && layer.strokeColor !== 'transparent' ? layer.strokeColor : '#ffffff');
                      const thumbOpacity = (layer.opacity ?? 100) / 100;

                      if (layer.shapeType === 'circle') {
                        return (
                          <div
                            className={styles.circleThumb}
                            style={{
                              background: thumbBg === 'transparent' ? '#444444' : thumbBg,
                              opacity: thumbOpacity,
                            }}
                          />
                        );
                      }
                      if (layer.shapeType === 'rect' || layer.shapeType === 'rounded-rect') {
                        return (
                          <div
                            className={styles.rectThumb}
                            style={{
                              background: thumbBg === 'transparent' ? '#444444' : thumbBg,
                              opacity: thumbOpacity,
                            }}
                          />
                        );
                      }
                      if (layer.shapeType === 'polygon') {
                        const { pathData } = buildPolygonGeometry(
                          20,
                          20,
                          layer.sides ?? layer.polygonSides ?? 6,
                          Math.min(4, layer.cornerRadius ?? 0),
                          2,
                          2
                        );
                        return (
                          <svg width="24" height="24" viewBox="0 0 24 24" style={{ opacity: thumbOpacity }}>
                            <path
                              d={pathData}
                              fill={thumbBg === 'transparent' ? 'none' : thumbFillSolid}
                              stroke={thumbStroke}
                              strokeWidth="1.6"
                            />
                          </svg>
                        );
                      }
                      if (layer.shapeType === 'star') {
                        const { pointsAttr } = buildStarGeometry(
                          20,
                          20,
                          layer.starPoints ?? 5,
                          layer.innerRadius ?? 45,
                          100,
                          2,
                          2
                        );
                        return (
                          <svg width="24" height="24" viewBox="0 0 24 24" style={{ opacity: thumbOpacity }}>
                            <polygon
                              points={pointsAttr}
                              fill={thumbBg === 'transparent' ? 'none' : thumbFillSolid}
                              stroke={thumbStroke}
                              strokeWidth="1.4"
                              strokeLinejoin="round"
                            />
                          </svg>
                        );
                      }
                      if (layer.shapeType === 'line') {
                        const ep = getLineEndpointsInLayer(layer, 18, 18, 3, 3);
                        return (
                          <svg width="24" height="24" viewBox="0 0 24 24" style={{ opacity: thumbOpacity }}>
                            <line
                              x1={ep.x1}
                              y1={ep.y1}
                              x2={ep.x2}
                              y2={ep.y2}
                              stroke={thumbStroke}
                              strokeWidth="2.4"
                              strokeLinecap="round"
                            />
                          </svg>
                        );
                      }
                      if (layer.shapeType === 'arrow') {
                        const geom = buildArrowGeometry(
                          { ...layer, strokeWidth: 2, arrowHeadSize: 6, baseArrowLength: 0 },
                          18,
                          18,
                          3,
                          3
                        );
                        return (
                          <svg width="24" height="24" viewBox="0 0 24 24" style={{ opacity: thumbOpacity }}>
                            <line
                              x1={geom.shaftX1}
                              y1={geom.shaftY1}
                              x2={geom.shaftX2}
                              y2={geom.shaftY2}
                              stroke={thumbStroke}
                              strokeWidth="2"
                              strokeLinecap="round"
                            />
                            {geom.startHeadAttr && <polygon points={geom.startHeadAttr} fill={thumbStroke} />}
                            {geom.endHeadAttr && <polygon points={geom.endHeadAttr} fill={thumbStroke} />}
                          </svg>
                        );
                      }
                      if (layer.shapeType === 'custom-shape') {
                        const template =
                          layer.customPathTemplate ||
                          getCustomShapePreset(layer.customShapeId).pathTemplate;
                        const d = scaleNormalizedSvgPath(template, 20, 20, 2, 2);
                        return (
                          <svg width="24" height="24" viewBox="0 0 24 24" style={{ opacity: thumbOpacity }}>
                            <path
                              d={d}
                              fill={thumbBg === 'transparent' ? 'none' : thumbFillSolid}
                              stroke={thumbStroke}
                              strokeWidth="1.4"
                              strokeLinejoin="round"
                            />
                          </svg>
                        );
                      }
                      return (
                        <div
                          className={styles.shapeSwatch}
                          style={{
                            background: thumbBg === 'transparent' ? '#444444' : thumbBg,
                            opacity: thumbOpacity,
                            borderColor: thumbStroke,
                          }}
                        />
                      );
                    })() : (
                      /* Blank layer */
                      <div className={styles.blankThumbInner} />
                    )}
                  </div>
                )}

                {/* Layer Mask Thumbnail (if present and not group) */}
                {!isGroup && hasMask && (
                  <div
                    className={`${styles.maskThumbnail} ${isEditingMask ? styles.thumbSelectedTarget : ''
                      }`}
                    draggable={false}
                    onDragStart={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectMaskTarget?.(layer.id);
                      onSelectLayer?.(layer.id);
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                    }}
                    title="Layer Mask: click to paint/edit mask"
                    data-testid={`layer-mask-thumb-${layer.id}`}
                  >
                    {layer.mask.dataUrl ? (
                      <img
                        src={layer.mask.dataUrl}
                        alt="Mask"
                        draggable={false}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <div style={{ width: '100%', height: '100%', background: '#ffffff' }} />
                    )}
                  </div>
                )}

                {/* Layer Name / Inline Rename Input */}
                <div className={styles.nameWrap}>
                  {isRenaming ? (
                    <input
                      type="text"
                      value={renameValue}
                      autoFocus
                      onChange={(e) => setRenameValue(e.target.value)}
                      onBlur={() => handleCommitRename(layer.id)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Enter') handleCommitRename(layer.id);
                        if (e.key === 'Escape') setRenamingId(null);
                      }}
                      className={styles.renameInput}
                      data-testid="layer-rename-input"
                    />
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', overflow: 'hidden' }}>
                      <span
                        className={styles.layerNameText}
                        onDoubleClick={() => handleStartRename(layer)}
                        title="Double-click to rename"
                        data-testid={`layer-name-${layer.id}`}
                      >
                        {layer.name || (isGroup ? 'Group' : layer.type === 'text' ? layer.text || 'Text Layer' : 'Layer')}
                      </span>
                      {isGroup && (
                        <span className={styles.groupChildCount} data-testid={`group-count-${layer.id}`}>
                          ({childCount})
                        </span>
                      )}
                      {!isGroup && hasLayerStyles(layer) && (
                        <span
                          className={styles.fxBadge}
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenBlendingOptions?.(layer);
                          }}
                          title="Layer Styles Active – click to edit"
                          data-testid={`layer-fx-badge-${layer.id}`}
                        >
                          fx
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Three-Dot Menu Trigger */}
                <button
                  type="button"
                  className={styles.threeDotBtn}
                  onClick={(e) => handleOpenMenu(e, layer)}
                  onDoubleClick={(e) => e.stopPropagation()}
                  title={isGroup ? 'Group Options' : 'Layer Options & Blending'}
                  data-testid={`layer-menu-btn-${layer.id}`}
                >
                  <MoreVertical size={14} />
                </button>

                {/* Lock Status Button */}
                <button
                  type="button"
                  className={styles.iconToggleBtn}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleLock(layer.id);
                  }}
                  onDoubleClick={(e) => e.stopPropagation()}
                  title={layer.locked ? (isGroup ? 'Unlock Group' : 'Unlock Layer') : (isGroup ? 'Lock Group' : 'Lock Layer')}
                  aria-label="Toggle Lock"
                  data-testid={`layer-lock-${layer.id}`}
                >
                  {layer.locked ? (
                    <Lock size={14} className={styles.lockedIcon} />
                  ) : (
                    <Unlock size={14} className={styles.unlockedIcon} />
                  )}
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* 3. Dedicated Bottom Action Icons Bar (Requirement #2) */}
      <div className={styles.bottomActionsBar} data-testid="layers-bottom-toolbar">
        <div className={styles.bottomActionsGroup}>
          {/* Create New Layer */}
          <button
            type="button"
            className={`${styles.bottomActionBtn} ${styles.bottomActionBtnPrimary}`}
            disabled={!hasImage}
            onClick={onAddBlankLayer}
            title={hasImage ? "Create New Layer" : "Open or create a document first"}
            aria-label="Create New Layer"
            data-testid="layers-add-btn"
          >
            <Plus size={15} />
          </button>

          {/* Create New Group */}
          <button
            type="button"
            className={styles.bottomActionBtn}
            disabled={!hasImage}
            onClick={onAddGroup}
            title={hasImage ? "Create New Group" : "Open or create a document first"}
            aria-label="Create New Group"
            data-testid="layers-group-btn"
          >
            <FolderPlus size={15} />
          </button>

          {/* Duplicate Layer */}
          <button
            type="button"
            className={styles.bottomActionBtn}
            disabled={!hasImage || activeSelectedIds.length === 0}
            onClick={() => {
              if (onDuplicateLayers) onDuplicateLayers(activeSelectedIds);
              else if (selectedLayerId) onDuplicateLayer?.(selectedLayerId);
            }}
            title={hasImage ? "Duplicate Selected Layer(s)" : "Open or create a document first"}
            aria-label="Duplicate Layers"
            data-testid="layers-dup-btn"
          >
            <Copy size={14} />
          </button>

          {/* Delete Layer */}
          <button
            type="button"
            className={`${styles.bottomActionBtn} ${styles.bottomActionBtnDanger}`}
            disabled={!hasImage || activeSelectedIds.length === 0}
            onClick={() => {
              if (onDeleteLayers) onDeleteLayers(activeSelectedIds);
              else if (selectedLayerId) onDeleteLayer?.(selectedLayerId);
            }}
            title={hasImage ? "Delete Selected Layer(s) (Delete/Backspace)" : "Open or create a document first"}
            aria-label="Delete Layers"
            data-testid="layers-del-btn"
          >
            <Trash2 size={14} />
          </button>

          <div className={styles.bottomToolbarDivider} />

          {/* Move Layer Up */}
          <button
            type="button"
            className={styles.bottomActionBtn}
            disabled={!hasImage || !canMoveUp}
            onClick={() => {
              if (activeSelectedIds.length > 0) onMoveLayers?.(activeSelectedIds, 'up');
              else if (selectedLayerId) onMoveLayer?.(selectedLayerId, 'up');
            }}
            title="Move Layer Up (Ctrl+])"
            aria-label="Move Up"
            data-testid="layer-order-up-btn"
          >
            <ArrowUp size={14} />
          </button>

          {/* Move Layer Down */}
          <button
            type="button"
            className={styles.bottomActionBtn}
            disabled={!hasImage || !canMoveDown}
            onClick={() => {
              if (activeSelectedIds.length > 0) onMoveLayers?.(activeSelectedIds, 'down');
              else if (selectedLayerId) onMoveLayer?.(selectedLayerId, 'down');
            }}
            title="Move Layer Down (Ctrl+[)"
            aria-label="Move Down"
            data-testid="layer-order-down-btn"
          >
            <ArrowDown size={14} />
          </button>

          {/* Add Layer Mask */}
          <button
            type="button"
            className={styles.bottomActionBtn}
            disabled={!hasImage || !currentActiveLayer}
            onClick={() => currentActiveLayer && onAddLayerMask?.(currentActiveLayer.id, 'reveal-all')}
            title="Add Layer Mask"
            aria-label="Add Layer Mask"
            data-testid="layers-add-mask-btn"
          >
            <SquareCode size={14} />
          </button>

          {/* Blending Options Quick Trigger */}
          <button
            type="button"
            className={styles.bottomActionBtn}
            disabled={!hasImage || !currentActiveLayer}
            onClick={() => currentActiveLayer && onOpenBlendingOptions?.(currentActiveLayer)}
            title="Blending Options..."
            aria-label="Blending Options"
            data-testid="layer-blending-quick-btn"
          >
            <Sliders size={14} />
          </button>
        </div>
      </div>

      {/* 4. Three-Dot & Right-Click Context Menu (Requirement #3) */}
      {contextMenu && (
        <>
          <div
            className={styles.contextMenuBackdrop}
            onClick={() => setContextMenu(null)}
            onContextMenu={(e) => {
              e.preventDefault();
              setContextMenu(null);
            }}
          />
          <div
            className={styles.contextMenuPopup}
            style={contextMenu.style || { left: contextMenu.x, top: contextMenu.y }}
            role="menu"
            data-testid="layer-context-menu"
          >
            {contextMenu.layer.type === 'group' ? (
              <>
                {/* Rename Group */}
                <button
                  type="button"
                  className={styles.contextMenuItem}
                  onClick={() => {
                    setContextMenu(null);
                    handleStartRename(contextMenu.layer);
                  }}
                  data-testid="menu-rename-group"
                >
                  <Edit2 size={13} />
                  <span className={styles.contextMenuLabel}>Rename Group</span>
                </button>

                {/* Duplicate Group */}
                <button
                  type="button"
                  className={styles.contextMenuItem}
                  onClick={() => {
                    setContextMenu(null);
                    onDuplicateLayer?.(contextMenu.layer.id);
                  }}
                  data-testid="menu-duplicate-group"
                >
                  <Copy size={13} />
                  <span className={styles.contextMenuLabel}>Duplicate Group</span>
                  <span className={styles.contextMenuShortcut}>Ctrl+J</span>
                </button>

                {/* Duplicate Group Into Another Document */}
                {onDuplicateInto && (
                  <button
                    type="button"
                    className={styles.contextMenuItem}
                    onClick={() => {
                      const targetLayer = contextMenu.layer;
                      setContextMenu(null);
                      onDuplicateInto(targetLayer);
                    }}
                    data-testid="menu-duplicate-group-into"
                  >
                    <Copy size={13} />
                    <span className={styles.contextMenuLabel}>Duplicate Into...</span>
                  </button>
                )}

                {/* Ungroup */}
                <button
                  type="button"
                  className={styles.contextMenuItem}
                  onClick={() => {
                    setContextMenu(null);
                    onUngroup?.();
                  }}
                  data-testid="menu-ungroup-group"
                >
                  <FolderMinus size={13} />
                  <span className={styles.contextMenuLabel}>Ungroup</span>
                  <span className={styles.contextMenuShortcut}>Ctrl+Shift+G</span>
                </button>

                <div className={styles.contextMenuDivider} />

                {/* Move Up */}
                <button
                  type="button"
                  className={styles.contextMenuItem}
                  disabled={!canMoveUp}
                  onClick={() => {
                    setContextMenu(null);
                    onMoveLayer?.(contextMenu.layer.id, 'up');
                  }}
                  data-testid="menu-move-up"
                >
                  <ArrowUp size={13} />
                  <span className={styles.contextMenuLabel}>Move Up</span>
                  <span className={styles.contextMenuShortcut}>Ctrl+]</span>
                </button>

                {/* Move Down */}
                <button
                  type="button"
                  className={styles.contextMenuItem}
                  disabled={!canMoveDown}
                  onClick={() => {
                    setContextMenu(null);
                    onMoveLayer?.(contextMenu.layer.id, 'down');
                  }}
                  data-testid="menu-move-down"
                >
                  <ArrowDown size={13} />
                  <span className={styles.contextMenuLabel}>Move Down</span>
                  <span className={styles.contextMenuShortcut}>Ctrl+[</span>
                </button>

                <div className={styles.contextMenuDivider} />

                {/* Delete Group */}
                <button
                  type="button"
                  className={`${styles.contextMenuItem} ${styles.contextMenuItemDanger}`}
                  onClick={() => {
                    setContextMenu(null);
                    onDeleteLayer?.(contextMenu.layer.id);
                  }}
                  data-testid="menu-delete-group"
                >
                  <Trash2 size={13} />
                  <span className={styles.contextMenuLabel}>Delete Group</span>
                  <span className={styles.contextMenuShortcut}>Del</span>
                </button>
              </>
            ) : (
              <>
                {/* Blending Options */}
                <button
                  type="button"
                  className={styles.contextMenuItem}
                  onClick={() => {
                    setContextMenu(null);
                    onOpenBlendingOptions?.(contextMenu.layer);
                  }}
                  data-testid="menu-blending-options"
                >
                  <Sliders size={13} />
                  <span className={styles.contextMenuLabel}>Blending Options...</span>
                </button>

                <div className={styles.contextMenuDivider} />

                {/* Group Selected Layers */}
                <button
                  type="button"
                  className={styles.contextMenuItem}
                  onClick={() => {
                    setContextMenu(null);
                    onGroupSelected?.();
                  }}
                  data-testid="menu-group-selected"
                >
                  <Folder size={13} />
                  <span className={styles.contextMenuLabel}>Group Selected Layers</span>
                  <span className={styles.contextMenuShortcut}>Ctrl+G</span>
                </button>

                {/* Ungroup Layer */}
                {contextMenu.layer.parentId && (
                  <button
                    type="button"
                    className={styles.contextMenuItem}
                    onClick={() => {
                      setContextMenu(null);
                      onUngroup?.();
                    }}
                    data-testid="menu-ungroup-layer"
                  >
                    <FolderMinus size={13} />
                    <span className={styles.contextMenuLabel}>Ungroup</span>
                    <span className={styles.contextMenuShortcut}>Ctrl+Shift+G</span>
                  </button>
                )}

                <div className={styles.contextMenuDivider} />

                {/* Clipping Mask */}
                <button
                  type="button"
                  className={styles.contextMenuItem}
                  onClick={() => {
                    setContextMenu(null);
                    onToggleClippingMask?.(contextMenu.layer.id);
                  }}
                  data-testid="menu-clipping-mask"
                >
                  <CornerDownRight size={13} />
                  <span className={styles.contextMenuLabel}>
                    {contextMenu.layer.clippingMask
                      ? 'Release Clipping Mask'
                      : 'Create Clipping Mask'}
                  </span>
                </button>

                {/* Layer Mask Submenu / Toggle */}
                {contextMenu.layer.mask ? (
                  <button
                    type="button"
                    className={styles.contextMenuItem}
                    onClick={() => {
                      setContextMenu(null);
                      onDeleteLayerMask?.(contextMenu.layer.id);
                    }}
                    data-testid="menu-delete-mask"
                  >
                    <SquareCode size={13} />
                    <span className={styles.contextMenuLabel}>Delete Layer Mask</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className={styles.contextMenuItem}
                      onClick={() => {
                        setContextMenu(null);
                        onAddLayerMask?.(contextMenu.layer.id, 'reveal-all');
                      }}
                      data-testid="menu-add-mask-reveal"
                    >
                      <SquareCode size={13} />
                      <span className={styles.contextMenuLabel}>Add Layer Mask (Reveal All)</span>
                    </button>
                    <button
                      type="button"
                      className={styles.contextMenuItem}
                      onClick={() => {
                        setContextMenu(null);
                        onAddLayerMask?.(contextMenu.layer.id, 'hide-all');
                      }}
                      data-testid="menu-add-mask-hide"
                    >
                      <SquareCode size={13} />
                      <span className={styles.contextMenuLabel}>Add Layer Mask (Hide All)</span>
                    </button>
                  </>
                )}

                <div className={styles.contextMenuDivider} />

                {/* Merge Layers (when 2+ layers selected) */}
                {activeSelectedIds.length > 1 && (
                  <button
                    type="button"
                    className={styles.contextMenuItem}
                    onClick={() => {
                      setContextMenu(null);
                      onMergeLayers?.(activeSelectedIds);
                    }}
                    data-testid="menu-merge-layers"
                  >
                    <Layers size={13} />
                    <span className={styles.contextMenuLabel}>Merge Selected Layers</span>
                  </button>
                )}

                {/* Duplicate */}
                <button
                  type="button"
                  className={styles.contextMenuItem}
                  onClick={() => {
                    setContextMenu(null);
                    onDuplicateLayer?.(contextMenu.layer.id);
                  }}
                  data-testid="menu-duplicate-layer"
                >
                  <Copy size={13} />
                  <span className={styles.contextMenuLabel}>Duplicate Layer</span>
                  <span className={styles.contextMenuShortcut}>Ctrl+J</span>
                </button>

                {/* Duplicate Into Another Document */}
                {onDuplicateInto && (
                  <button
                    type="button"
                    className={styles.contextMenuItem}
                    onClick={() => {
                      const targetLayer = contextMenu.layer;
                      setContextMenu(null);
                      onDuplicateInto(targetLayer);
                    }}
                    data-testid="menu-duplicate-into"
                  >
                    <Copy size={13} />
                    <span className={styles.contextMenuLabel}>Duplicate Into...</span>
                  </button>
                )}

                {/* Rename */}
                <button
                  type="button"
                  className={styles.contextMenuItem}
                  onClick={() => {
                    setContextMenu(null);
                    handleStartRename(contextMenu.layer);
                  }}
                  data-testid="menu-rename-layer"
                >
                  <Edit2 size={13} />
                  <span className={styles.contextMenuLabel}>Rename Layer</span>
                </button>

                <div className={styles.contextMenuDivider} />

                {/* Move Up */}
                <button
                  type="button"
                  className={styles.contextMenuItem}
                  disabled={!canMoveUp}
                  onClick={() => {
                    setContextMenu(null);
                    onMoveLayer?.(contextMenu.layer.id, 'up');
                  }}
                  data-testid="menu-move-up"
                >
                  <ArrowUp size={13} />
                  <span className={styles.contextMenuLabel}>Move Up</span>
                  <span className={styles.contextMenuShortcut}>Ctrl+]</span>
                </button>

                {/* Move Down */}
                <button
                  type="button"
                  className={styles.contextMenuItem}
                  disabled={!canMoveDown}
                  onClick={() => {
                    setContextMenu(null);
                    onMoveLayer?.(contextMenu.layer.id, 'down');
                  }}
                  data-testid="menu-move-down"
                >
                  <ArrowDown size={13} />
                  <span className={styles.contextMenuLabel}>Move Down</span>
                  <span className={styles.contextMenuShortcut}>Ctrl+[</span>
                </button>

                {/* Bring to Front */}
                <button
                  type="button"
                  className={styles.contextMenuItem}
                  disabled={!canMoveUp}
                  onClick={() => {
                    setContextMenu(null);
                    onBringToFront?.(contextMenu.layer.id);
                  }}
                  data-testid="menu-bring-front"
                >
                  <ChevronsUp size={13} />
                  <span className={styles.contextMenuLabel}>Bring to Front</span>
                  <span className={styles.contextMenuShortcut}>Ctrl+Shift+]</span>
                </button>

                {/* Send to Back */}
                <button
                  type="button"
                  className={styles.contextMenuItem}
                  disabled={!canMoveDown}
                  onClick={() => {
                    setContextMenu(null);
                    onSendToBack?.(contextMenu.layer.id);
                  }}
                  data-testid="menu-send-back"
                >
                  <ChevronsDown size={13} />
                  <span className={styles.contextMenuLabel}>Send to Back</span>
                  <span className={styles.contextMenuShortcut}>Ctrl+Shift+[</span>
                </button>

                <div className={styles.contextMenuDivider} />

                {/* Delete */}
                <button
                  type="button"
                  className={`${styles.contextMenuItem} ${styles.contextMenuItemDanger}`}
                  onClick={() => {
                    setContextMenu(null);
                    onDeleteLayer?.(contextMenu.layer.id);
                  }}
                  data-testid="menu-delete-layer"
                >
                  <Trash2 size={13} />
                  <span className={styles.contextMenuLabel}>Delete Layer</span>
                  <span className={styles.contextMenuShortcut}>Del</span>
                </button>
              </>
            )}

            {/* Global Group Options */}
            <div className={styles.contextMenuDivider} />
            <button
              type="button"
              className={styles.contextMenuItem}
              onClick={() => {
                setContextMenu(null);
                onAddGroup?.();
              }}
              data-testid="menu-new-group"
            >
              <FolderPlus size={13} />
              <span className={styles.contextMenuLabel}>New Group</span>
            </button>
            <button
              type="button"
              className={styles.contextMenuItem}
              onClick={() => {
                setContextMenu(null);
                onCollapseAllGroups?.();
              }}
              data-testid="menu-collapse-all-groups"
            >
              <Folder size={13} />
              <span className={styles.contextMenuLabel}>Collapse All Groups</span>
            </button>
            <button
              type="button"
              className={styles.contextMenuItem}
              onClick={() => {
                setContextMenu(null);
                onExpandAllGroups?.();
              }}
              data-testid="menu-expand-all-groups"
            >
              <FolderOpen size={13} />
              <span className={styles.contextMenuLabel}>Expand All Groups</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default LayersPanel;

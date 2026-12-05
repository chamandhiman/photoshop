import { convertShapeLayerToVectorPoints, generateSvgPath } from '../utils/vectorPathUtils';
import styles from './VectorPathOverlay.module.css';

/**
 * Photoshop-style Vector Path Canvas Overlay:
 * - Direct vector path and anchor point interaction on canvas (NO floating mini-toolbars)
 * - Live Pen tool drawing path & rubber-band preview line
 * - First anchor close-path hover indicator (pulsing ring)
 * - Anchor point nodes (squares) with zoom-resilient hit areas and high-contrast selection highlights
 * - Support for single and multi-node selection (Shift+Click)
 * - Bézier curve handles with grabbable control circles
 * - Shape body hit area for whole-shape movement
 * - Context-sensitive segment add indicator
 */
export function VectorPathOverlay({
  activeTool = 'pen',
  penPath,
  penHoverMode,
  penCursorPos,
  selectedLayer,
  selectedNodeIndex = null,
  selectedNodeIndices = [],
  onAnchorPointerDown,
  onAnchorDoubleClick,
  onAnchorContextMenu,
  onHandlePointerDown,
  onShapeBodyPointerDown,
  onClosePath,
  hoveredSegment,
  zoom = 1,
  isDrawingFreehand = false,
  isPathEditing = false,
  canvasWidth: _canvasWidth = 800,
  canvasHeight: _canvasHeight = 600,
}) {
  const isPencilTool = [
    'smooth-arc',
    'pencil',
    'pencil-solid-line',
    'pencil-dotted-line',
    'pencil-dashed-line',
  ].includes(activeTool);

  const isVectorActive = [
    'pen',
    'path-curve',
    'freeform-pen',
    'curvature-pen',
    'add-anchor-point',
    'delete-anchor-point',
    'convert-point',
    'direct-selection',
    'path-selection',
  ].includes(activeTool) ||
    Boolean(penPath?.points?.length) ||
    Boolean(isPathEditing) ||
    (isPencilTool && !isDrawingFreehand && selectedLayer?.type === 'shape' && selectedLayer?.shapeType === 'custom-path');

  if (!isVectorActive) return null;

  const effZoom = zoom && zoom > 0 ? zoom : 1;
  const anchorHitRadius = Math.max(16, 16 / effZoom);
  const handleHitRadius = Math.max(14, 14 / effZoom);

  // 1. Drawing Mode: User is placing points in penPath
  const isDrawing = Boolean(penPath && penPath.points && penPath.points.length > 0 && !penPath.closed);

  // 2. Editing Mode: A vector shape layer is selected
  const isEditingShape = Boolean(
    !isDrawing &&
    selectedLayer &&
    selectedLayer.type === 'shape'
  );

  // Determine active points to display
  let points = [];
  let originX = 0;
  let originY = 0;

  if (isDrawing) {
    points = penPath.points;
    originX = 0;
    originY = 0;
  } else if (isEditingShape) {
    points =
      selectedLayer.points && selectedLayer.points.length >= 2
        ? selectedLayer.points
        : convertShapeLayerToVectorPoints(selectedLayer);
    originX = selectedLayer.x || 0;
    originY = selectedLayer.y || 0;
  }

  // Points mapped into document coordinates
  const docPoints = points.map((p) => ({
    ...p,
    x: originX + p.x,
    y: originY + p.y,
    cp1: p.cp1 ? { x: originX + p.cp1.x, y: originY + p.cp1.y } : undefined,
    cp2: p.cp2 ? { x: originX + p.cp2.x, y: originY + p.cp2.y } : undefined,
  }));

  // Determine which node indices are selected
  const effectiveSelectedIndices =
    selectedNodeIndices && selectedNodeIndices.length > 0
      ? selectedNodeIndices
      : selectedNodeIndex !== null && selectedNodeIndex !== undefined
        ? [selectedNodeIndex]
        : [];

  return (
    <div
      className={styles.overlayRoot}
      data-testid="vector-path-overlay"
      data-hovermode={penHoverMode || ''}
      data-drawing={isDrawing ? 'true' : 'false'}
      data-editing={isEditingShape ? 'true' : 'false'}
    >
      <svg className={styles.svgLayer} aria-label="Vector path canvas overlay">
        {/* Render Live Path when Drawing */}
        {isDrawing && (
          <>
            {/* Committed Segments so far */}
            <path
              d={(() => {
                let d = '';
                points.forEach((pt, i) => {
                  if (i === 0) d += `M ${pt.x} ${pt.y} `;
                  else if (pt.cp1 && pt.cp2) d += `C ${pt.cp1.x} ${pt.cp1.y}, ${pt.cp2.x} ${pt.cp2.y}, ${pt.x} ${pt.y} `;
                  else d += `L ${pt.x} ${pt.y} `;
                });
                return d;
              })()}
              className={styles.activePathLine}
              data-testid="active-pen-path"
            />

            {/* Rubber-band preview line from last point to cursor */}
            {penCursorPos && points.length > 0 && (
              <line
                x1={points[points.length - 1].x}
                y1={points[points.length - 1].y}
                x2={penHoverMode === 'close' ? points[0].x : penCursorPos.x}
                y2={penHoverMode === 'close' ? points[0].y : penCursorPos.y}
                className={styles.rubberBandLine}
              />
            )}
          </>
        )}

        {/* Hovered Segment Add-Node Indicator */}
        {hoveredSegment && (
          <g pointerEvents="none">
            <circle
              cx={hoveredSegment.projectedX}
              cy={hoveredSegment.projectedY}
              r="4.5"
              fill="#22c55e"
              stroke="#ffffff"
              strokeWidth="2"
            />
          </g>
        )}

        {/* Shape body hit area and outline when editing shape layer */}
        {isEditingShape && docPoints.length >= 2 && (
          <g data-testid="shape-path-group">
            {/* Wide hit area covering shape body for whole shape movement */}
            <path
              d={generateSvgPath(docPoints, true)}
              fill="rgba(0, 0, 0, 0.001)"
              stroke="transparent"
              strokeWidth={Math.max(16, 16 / effZoom)}
              style={{
                cursor: activeTool === 'direct-selection' ? 'default' : 'inherit',
                pointerEvents: activeTool === 'path-selection' || activeTool === 'direct-selection' ? 'all' : 'none',
              }}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.stopPropagation();
                onShapeBodyPointerDown?.(e);
              }}
              data-testid="shape-body-hit-area"
              title="Drag shape body to move shape"
            />

            {/* Visible Vector Outline */}
            <path
              d={generateSvgPath(docPoints, selectedLayer?.closed !== false)}
              className={styles.shapePathOutline}
              data-testid="shape-outline-path"
              style={{ pointerEvents: 'none' }}
            />
          </g>
        )}

        {/* Bézier Direction Handles for Selected Nodes */}
        {effectiveSelectedIndices.map((sIdx) => {
          const pt = docPoints[sIdx];
          if (!pt) return null;
          return (
            <g key={`bezier-handles-${sIdx}`} data-testid="bezier-handles-group">
              {/* Handle 1 (cp1) */}
              {pt.cp1 && (
                <g key={`handle-cp1-${sIdx}`}>
                  <line
                    x1={pt.x}
                    y1={pt.y}
                    x2={pt.cp1.x}
                    y2={pt.cp1.y}
                    className={styles.handleConnectorLine}
                    pointerEvents="none"
                  />
                  {/* Invisible hit target for cp1 */}
                  <circle
                    cx={pt.cp1.x}
                    cy={pt.cp1.y}
                    r={handleHitRadius}
                    fill="transparent"
                    pointerEvents="all"
                    cursor="grab"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onHandlePointerDown?.(sIdx, 'cp1', e);
                    }}
                    data-testid={`bezier-handle-hit-cp1-${sIdx}`}
                  />
                  <circle
                    cx={pt.cp1.x}
                    cy={pt.cp1.y}
                    className={styles.handleControlCircle}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onHandlePointerDown?.(sIdx, 'cp1', e);
                    }}
                    data-testid="bezier-handle-cp1"
                    title="Drag Bézier handle (cp1)"
                  />
                </g>
              )}

              {/* Handle 2 (cp2) */}
              {pt.cp2 && (
                <g key={`handle-cp2-${sIdx}`}>
                  <line
                    x1={pt.x}
                    y1={pt.y}
                    x2={pt.cp2.x}
                    y2={pt.cp2.y}
                    className={styles.handleConnectorLine}
                    pointerEvents="none"
                  />
                  {/* Invisible hit target for cp2 */}
                  <circle
                    cx={pt.cp2.x}
                    cy={pt.cp2.y}
                    r={handleHitRadius}
                    fill="transparent"
                    pointerEvents="all"
                    cursor="grab"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onHandlePointerDown?.(sIdx, 'cp2', e);
                    }}
                    data-testid={`bezier-handle-hit-cp2-${sIdx}`}
                  />
                  <circle
                    cx={pt.cp2.x}
                    cy={pt.cp2.y}
                    className={styles.handleControlCircle}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onHandlePointerDown?.(sIdx, 'cp2', e);
                    }}
                    data-testid="bezier-handle-cp2"
                    title="Drag Bézier handle (cp2)"
                  />
                </g>
              )}
            </g>
          );
        })}

        {/* Render Anchor Point Nodes (On top of body & handles) */}
        {points.map((pt, idx) => {
          const docX = originX + pt.x;
          const docY = originY + pt.y;
          const isSelected = effectiveSelectedIndices.includes(idx);
          const isFirstInDrawing = isDrawing && idx === 0;
          const canClose = isFirstInDrawing && points.length >= 3;
          const isCloseHovered = isFirstInDrawing && (penHoverMode === 'close' || canClose);

          const handleAnchorPointerDown = (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.button === 2) {
              return;
            }
            if (canClose) {
              onClosePath?.();
              return;
            }
            onAnchorPointerDown?.(idx, e);
          };

          const handleAnchorDoubleClick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            onAnchorDoubleClick?.(idx, e);
          };

          const handleAnchorContextMenu = (e) => {
            e.preventDefault();
            e.stopPropagation();
            onAnchorContextMenu?.(idx, e);
          };

          const halfNodeSize = Math.max(4, 4 / effZoom);
          const nodeSize = halfNodeSize * 2;

          return (
            <g
              key={`anchor-${pt.id || idx}`}
              onPointerDown={handleAnchorPointerDown}
              onDoubleClick={handleAnchorDoubleClick}
              onContextMenu={handleAnchorContextMenu}
            >
              {/* Close Ring Indicator on First Node when Close Ready */}
              {isCloseHovered && (
                <circle
                  cx={docX}
                  cy={docY}
                  r={Math.max(10, 10 / effZoom)}
                  className={styles.closeRingIndicator}
                  pointerEvents="none"
                />
              )}

              {/* Large Invisible Hit Target (Zoom Resilient Hit Area) */}
              <circle
                cx={docX}
                cy={docY}
                r={anchorHitRadius}
                fill="transparent"
                pointerEvents="all"
                style={{
                  cursor: canClose ? 'crosshair' : activeTool === 'direct-selection' ? 'default' : 'inherit',
                }}
                onPointerDown={handleAnchorPointerDown}
                data-testid={`anchor-hit-target-${idx}`}
                data-can-close={canClose ? 'true' : 'false'}
              />

              {/* Visible Anchor Square Handle */}
              <rect
                x={docX - halfNodeSize}
                y={docY - halfNodeSize}
                width={nodeSize}
                height={nodeSize}
                className={`${styles.anchorNode} ${isSelected ? styles.anchorNodeSelected : ''} ${isCloseHovered ? styles.anchorNodeStartClose : ''}`}
                onPointerDown={handleAnchorPointerDown}
                data-testid={`anchor-node-${idx}`}
                data-node-selected={isSelected ? 'true' : 'false'}
                data-start-anchor={isFirstInDrawing ? 'true' : 'false'}
                data-can-close={canClose ? 'true' : 'false'}
                title={
                  canClose
                    ? 'Click to close path'
                    : isFirstInDrawing
                      ? 'Starting Anchor'
                      : `Anchor Point ${idx + 1} (${pt.type || 'corner'})${isSelected ? ' [Selected]' : ''}`
                }
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default VectorPathOverlay;

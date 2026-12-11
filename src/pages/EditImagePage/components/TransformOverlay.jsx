import { useState, useRef, useEffect } from 'react';
import {
  getLayerCorners,
  isQuadDefault,
  getLayerCornerRadii,
} from '../utils/transformMatrix';
import styles from './TransformOverlay.module.css';

export function TransformOverlay({
  layer,
  zoom = 1,
  activeTransformMode = null, // 'free' | 'skew' | 'distort' | 'perspective' | 'scale' | 'rotate'
  onUpdateLayer,
  onCommitTransform,
  onCancelTransform,
  onRotate,
}) {
  const [, setDragState] = useState(null);
  const [hudInfo, setHudInfo] = useState(null);
  const dragRef = useRef(null);

  const effZoom = zoom || 1;
  const width = Math.max(10, layer?.width || 100);
  const height = Math.max(10, layer?.height || 100);
  const corners = getLayerCorners(layer);
  const hasDistortion = !isQuadDefault(corners, width, height);

  // Pivot point in layer coordinates
  const pivotX = layer?.pivotX ?? width / 2;
  const pivotY = layer?.pivotY ?? height / 2;

  // Corner radii only apply to Rounded Rectangle layers (Rectangles always keep sharp 0px corners)
  const isRectShape = layer?.type === 'shape' && layer?.shapeType === 'rounded-rect';
  const radii = getLayerCornerRadii(layer);

  // Keyboard shortcut listeners (Enter to commit, Escape to cancel)
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Enter') {
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        onCommitTransform?.(true);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onCancelTransform?.();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCommitTransform, onCancelTransform]);

  // Pointer event start
  const handleHandlePointerDown = (e, handleType, cornerIndex = null) => {
    e.stopPropagation();
    e.preventDefault();

    const clientX = e.clientX !== undefined ? e.clientX : e.touches?.[0]?.clientX;
    const clientY = e.clientY !== undefined ? e.clientY : e.touches?.[0]?.clientY;
    if (clientX === undefined || clientY === undefined) return;

    const startCorners = corners.map((pt) => ({ ...pt }));
    const startX = layer.x ?? 0;
    const startY = layer.y ?? 0;
    const startW = width;
    const startH = height;
    const startRot = layer.rotation || 0;
    const startPivot = { x: pivotX, y: pivotY };
    const overlayEl = e.currentTarget?.closest?.('[data-testid="transform-overlay"]');
    const stageEl = overlayEl?.parentElement;
    const stageRect = stageEl?.getBoundingClientRect?.();
    const pivotScreenX = stageRect ? stageRect.left + (startX + pivotX) * effZoom : clientX;
    const pivotScreenY = stageRect ? stageRect.top + (startY + pivotY) * effZoom : clientY;
    const startRadii = { ...radii };
    const startFontSize = layer.fontSize;
    const startPoints = layer.points ? JSON.parse(JSON.stringify(layer.points)) : null;

    // Base mode determination
    const baseMode = activeTransformMode || 'free';

    dragRef.current = {
      handleType,
      cornerIndex,
      mode: baseMode,
      startClientX: clientX,
      startClientY: clientY,
      startCorners,
      startX,
      startY,
      startW,
      startH,
      startRot,
      startPivot,
      pivotScreenX,
      pivotScreenY,
      startRadii,
      startFontSize,
      startPoints,
      shiftKey: e.shiftKey,
      altKey: e.altKey,
      ctrlKey: e.ctrlKey || e.metaKey,
      hasMoved: false,
    };
    setDragState({ handleType, mode: baseMode });

    const handlePointerMove = (moveEvt) => {
      if (!dragRef.current) return;
      if (moveEvt.cancelable) moveEvt.preventDefault();

      const curX = moveEvt.clientX !== undefined ? moveEvt.clientX : moveEvt.touches?.[0]?.clientX;
      const curY = moveEvt.clientY !== undefined ? moveEvt.clientY : moveEvt.touches?.[0]?.clientY;
      if (curX === undefined || curY === undefined) return;

      dragRef.current.hasMoved = true;
      const d = dragRef.current;
      const dx = (curX - d.startClientX) / effZoom;
      const dy = (curY - d.startClientY) / effZoom;

      const isShift = Boolean(moveEvt.shiftKey);
      const isAlt = Boolean(moveEvt.altKey);
      const isCtrl = Boolean(moveEvt.ctrlKey || moveEvt.metaKey);

      // Determine dynamic mode based on modifier keys
      let currentMode = d.mode;
      if (isCtrl) {
        if (isAlt && isShift && ['nw', 'ne', 'se', 'sw'].includes(d.handleType)) {
          currentMode = 'perspective';
        } else if (isShift && ['n', 's', 'e', 'w'].includes(d.handleType)) {
          currentMode = 'skew';
        } else if (['nw', 'ne', 'se', 'sw', 'n', 's', 'e', 'w'].includes(d.handleType)) {
          currentMode = 'distort';
        }
      }

      // -----------------------------------------------------------------------
      // 1. Move Mode (Drag inside bounding box)
      // -----------------------------------------------------------------------
      if (d.handleType === 'move') {
        const newX = Math.round(d.startX + dx);
        const newY = Math.round(d.startY + dy);
        setHudInfo(`X: ${newX}px  Y: ${newY}px`);
        onUpdateLayer?.(layer.id, { x: newX, y: newY }, false);
        return;
      }

      // -----------------------------------------------------------------------
      // 2. Center Pivot Point Drag
      // -----------------------------------------------------------------------
      if (d.handleType === 'pivot') {
        const newPivotX = Math.round(d.startPivot.x + dx);
        const newPivotY = Math.round(d.startPivot.y + dy);
        setHudInfo(`Pivot: ${newPivotX}px, ${newPivotY}px`);
        onUpdateLayer?.(layer.id, { pivotX: newPivotX, pivotY: newPivotY }, false);
        return;
      }

      // -----------------------------------------------------------------------
      // 3. Corner Radius Handle Drag
      // -----------------------------------------------------------------------
      if (d.handleType === 'radius') {
        const sign = d.cornerIndex === 0 ? 1 : d.cornerIndex === 1 ? -1 : d.cornerIndex === 2 ? -1 : 1;
        const deltaRadius = Math.round((dx * sign + dy * (d.cornerIndex < 2 ? 1 : -1)) / 1.4);
        const baseVal =
          d.cornerIndex === 0
            ? d.startRadii.tl
            : d.cornerIndex === 1
              ? d.startRadii.tr
              : d.cornerIndex === 2
                ? d.startRadii.br
                : d.startRadii.bl;
        const maxR = Math.min(d.startW / 2, d.startH / 2);
        const newVal = Math.max(0, Math.min(maxR, baseVal + deltaRadius));

        setHudInfo(`Radius: ${newVal}px`);
        if (isAlt) {
          const newRadii = { ...d.startRadii };
          if (d.cornerIndex === 0) newRadii.tl = newVal;
          else if (d.cornerIndex === 1) newRadii.tr = newVal;
          else if (d.cornerIndex === 2) newRadii.br = newVal;
          else if (d.cornerIndex === 3) newRadii.bl = newVal;
          onUpdateLayer?.(layer.id, { cornerRadii: newRadii, borderRadius: newVal }, false);
        } else {
          onUpdateLayer?.(
            layer.id,
            {
              cornerRadii: { tl: newVal, tr: newVal, br: newVal, bl: newVal },
              borderRadius: newVal,
            },
            false
          );
        }
        return;
      }

      // -----------------------------------------------------------------------
      // 4. Rotation Drag (Top Knob or 4 Corner Rotation Hover Zones)
      // -----------------------------------------------------------------------
      if (d.handleType === 'rotate') {
        const startAngle = Math.atan2(d.startClientY - d.pivotScreenY, d.startClientX - d.pivotScreenX);
        const curAngle = Math.atan2(curY - d.pivotScreenY, curX - d.pivotScreenX);
        let angleDeltaDeg = ((curAngle - startAngle) * 180) / Math.PI;

        let newAngle = Math.round((d.startRot + angleDeltaDeg) * 10) / 10;
        if (isShift) {
          newAngle = Math.round(newAngle / 15) * 15;
        }
        newAngle = ((newAngle % 360) + 360) % 360;
        setHudInfo(`∠ ${newAngle.toFixed(1)}°`);
        onUpdateLayer?.(layer.id, { rotation: newAngle }, false);
        return;
      }

      // -----------------------------------------------------------------------
      // 5. Distort Mode: Independent 4-Corner Editing
      // -----------------------------------------------------------------------
      if (currentMode === 'distort') {
        const nextCorners = d.startCorners.map((pt) => ({ ...pt }));
        const idx = d.cornerIndex ?? (
          d.handleType === 'nw' ? 0 : d.handleType === 'ne' ? 1 : d.handleType === 'se' ? 2 : d.handleType === 'sw' ? 3 : 0
        );
        nextCorners[idx] = {
          x: Math.round(d.startCorners[idx].x + dx),
          y: Math.round(d.startCorners[idx].y + dy),
        };
        setHudInfo(`Distort: ΔX ${Math.round(dx)}px, ΔY ${Math.round(dy)}px`);
        onUpdateLayer?.(layer.id, { corners: nextCorners }, false);
        return;
      }

      // -----------------------------------------------------------------------
      // 6. Perspective Mode: Symmetric Opposite Corner Perspective
      // -----------------------------------------------------------------------
      if (currentMode === 'perspective') {
        const nextCorners = d.startCorners.map((pt) => ({ ...pt }));
        const idx = d.cornerIndex ?? (
          d.handleType === 'nw' ? 0 : d.handleType === 'ne' ? 1 : d.handleType === 'se' ? 2 : d.handleType === 'sw' ? 3 : 0
        );

        if (idx === 0) {
          nextCorners[0] = { x: Math.round(d.startCorners[0].x + dx), y: Math.round(d.startCorners[0].y + dy) };
          nextCorners[1] = { x: Math.round(d.startCorners[1].x - dx), y: Math.round(d.startCorners[1].y + dy) };
        } else if (idx === 1) {
          nextCorners[1] = { x: Math.round(d.startCorners[1].x + dx), y: Math.round(d.startCorners[1].y + dy) };
          nextCorners[0] = { x: Math.round(d.startCorners[0].x - dx), y: Math.round(d.startCorners[0].y + dy) };
        } else if (idx === 2) {
          nextCorners[2] = { x: Math.round(d.startCorners[2].x + dx), y: Math.round(d.startCorners[2].y + dy) };
          nextCorners[3] = { x: Math.round(d.startCorners[3].x - dx), y: Math.round(d.startCorners[3].y + dy) };
        } else if (idx === 3) {
          nextCorners[3] = { x: Math.round(d.startCorners[3].x + dx), y: Math.round(d.startCorners[3].y + dy) };
          nextCorners[2] = { x: Math.round(d.startCorners[2].x - dx), y: Math.round(d.startCorners[2].y + dy) };
        }
        setHudInfo('Perspective');
        onUpdateLayer?.(layer.id, { corners: nextCorners }, false);
        return;
      }

      // -----------------------------------------------------------------------
      // 7. Skew Mode: Edge Slid Along Axis
      // -----------------------------------------------------------------------
      if (currentMode === 'skew') {
        const nextCorners = d.startCorners.map((pt) => ({ ...pt }));
        if (d.handleType === 'n') {
          nextCorners[0] = { x: Math.round(d.startCorners[0].x + dx), y: d.startCorners[0].y };
          nextCorners[1] = { x: Math.round(d.startCorners[1].x + dx), y: d.startCorners[1].y };
        } else if (d.handleType === 's') {
          nextCorners[3] = { x: Math.round(d.startCorners[3].x + dx), y: d.startCorners[3].y };
          nextCorners[2] = { x: Math.round(d.startCorners[2].x + dx), y: d.startCorners[2].y };
        } else if (d.handleType === 'e') {
          nextCorners[1] = { x: d.startCorners[1].x, y: Math.round(d.startCorners[1].y + dy) };
          nextCorners[2] = { x: d.startCorners[2].x, y: Math.round(d.startCorners[2].y + dy) };
        } else if (d.handleType === 'w') {
          nextCorners[0] = { x: d.startCorners[0].x, y: Math.round(d.startCorners[0].y + dy) };
          nextCorners[3] = { x: d.startCorners[3].x, y: Math.round(d.startCorners[3].y + dy) };
        } else if (d.cornerIndex !== null) {
          nextCorners[d.cornerIndex] = {
            x: Math.round(d.startCorners[d.cornerIndex].x + dx),
            y: d.startCorners[d.cornerIndex].y,
          };
        }
        setHudInfo('Skew');
        onUpdateLayer?.(layer.id, { corners: nextCorners }, false);
        return;
      }

      // -----------------------------------------------------------------------
      // 8. Free Transform / Scale Mode: Rotation-aware 8 Handles (no jitter/drift)
      // -----------------------------------------------------------------------
      const rad = ((d.startRot || 0) * Math.PI) / 180;
      const cosR = Math.cos(rad);
      const sinR = Math.sin(rad);
      const localDx = dx * cosR + dy * sinR;
      const localDy = -dx * sinR + dy * cosR;

      let L = 0;
      let R = d.startW;
      let T = 0;
      let B = d.startH;

      if (['e', 'ne', 'se'].includes(d.handleType)) {
        R = Math.max(10, d.startW + localDx);
        if (isAlt) {
          L = Math.min(d.startW / 2 - 5, -localDx);
          R = Math.max(L + 10, d.startW + localDx);
        }
      } else if (['w', 'nw', 'sw'].includes(d.handleType)) {
        L = Math.min(d.startW - 10, localDx);
        if (isAlt) {
          R = Math.max(d.startW / 2 + 5, d.startW - localDx);
          L = Math.min(R - 10, localDx);
        }
      }

      if (['s', 'se', 'sw'].includes(d.handleType)) {
        B = Math.max(10, d.startH + localDy);
        if (isAlt) {
          T = Math.min(d.startH / 2 - 5, -localDy);
          B = Math.max(T + 10, d.startH + localDy);
        }
      } else if (['n', 'ne', 'nw'].includes(d.handleType)) {
        T = Math.min(d.startH - 10, localDy);
        if (isAlt) {
          B = Math.max(d.startH / 2 + 5, d.startH - localDy);
          T = Math.min(B - 10, localDy);
        }
      }

      const isCorner = ['nw', 'ne', 'se', 'sw'].includes(d.handleType);
      const proportional = isCorner ? !isShift : isShift;
      if (proportional && d.startW > 0 && d.startH > 0) {
        const aspect = d.startW / d.startH;
        const curW = R - L;
        const curH = B - T;
        if (isCorner ? curW / d.startW > curH / d.startH : ['e', 'w'].includes(d.handleType)) {
          const targetH = Math.max(10, curW / aspect);
          if (isAlt || ['e', 'w'].includes(d.handleType)) {
            const midY = (T + B) / 2;
            T = midY - targetH / 2;
            B = midY + targetH / 2;
          } else if (['nw', 'ne'].includes(d.handleType)) {
            T = B - targetH;
          } else {
            B = T + targetH;
          }
        } else {
          const targetW = Math.max(10, curH * aspect);
          if (isAlt || ['n', 's'].includes(d.handleType)) {
            const midX = (L + R) / 2;
            L = midX - targetW / 2;
            R = midX + targetW / 2;
          } else if (['nw', 'sw'].includes(d.handleType)) {
            L = R - targetW;
          } else {
            R = L + targetW;
          }
        }
      }

      const rL = Math.round(L);
      const rR = Math.round(R);
      const rT = Math.round(T);
      const rB = Math.round(B);

      const newW = Math.max(10, rR - rL);
      const newH = Math.max(10, rB - rT);

      let newX;
      let newY;
      if (Math.abs(d.startRot || 0) < 0.01) {
        newX = Math.round(d.startX + rL);
        newY = Math.round(d.startY + rT);
      } else {
        const center0X = d.startX + d.startW / 2;
        const center0Y = d.startY + d.startH / 2;
        const dLocalCenterX = (rL + rR - d.startW) / 2;
        const dLocalCenterY = (rT + rB - d.startH) / 2;
        const dDocCenterX = dLocalCenterX * cosR - dLocalCenterY * sinR;
        const dDocCenterY = dLocalCenterX * sinR + dLocalCenterY * cosR;
        newX = Math.round(center0X + dDocCenterX - newW / 2);
        newY = Math.round(center0Y + dDocCenterY - newH / 2);
      }

      setHudInfo(`W: ${newW}px  H: ${newH}px`);

      // Scale existing corners if present
      let nextCorners = undefined;
      if (layer.corners) {
        const scaleX = newW / d.startW;
        const scaleY = newH / d.startH;
        nextCorners = d.startCorners.map((c) => ({
          x: Math.round(c.x * scaleX),
          y: Math.round(c.y * scaleY),
        }));
      }

      const layerUpdates = {
        x: newX,
        y: newY,
        width: newW,
        height: newH,
        ...(nextCorners ? { corners: nextCorners } : {}),
      };

      // Text Layer: Scale font size proportionally without rasterizing!
      if (layer.type === 'text' && d.startFontSize) {
        const fontScale = newW / d.startW;
        layerUpdates.fontSize = Math.max(6, Math.round(d.startFontSize * fontScale));
      }

      // Vector Shape: Scale points proportionally without losing vector editability!
      if (d.startPoints && Array.isArray(d.startPoints)) {
        const sx = newW / d.startW;
        const sy = newH / d.startH;
        layerUpdates.points = d.startPoints.map((pt) => ({
          ...pt,
          x: Math.round(pt.x * sx),
          y: Math.round(pt.y * sy),
          cp1x: pt.cp1x !== undefined ? Math.round(pt.cp1x * sx) : undefined,
          cp1y: pt.cp1y !== undefined ? Math.round(pt.cp1y * sy) : undefined,
          cp2x: pt.cp2x !== undefined ? Math.round(pt.cp2x * sx) : undefined,
          cp2y: pt.cp2y !== undefined ? Math.round(pt.cp2y * sy) : undefined,
        }));
      }

      onUpdateLayer?.(layer.id, layerUpdates, false);
    };

    const handlePointerUp = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      dragRef.current = null;
      setDragState(null);
      setHudInfo(null);
      // NOTE: Free Transform remains active! Do NOT commit/close until Enter or toolbar Apply button.
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
  };

  const c0 = corners[0];
  const c1 = corners[1];
  const c2 = corners[2];
  const c3 = corners[3];

  return (
    <div
      className={styles.transformOverlay}
      style={{
        left: layer.x ?? 0,
        top: layer.y ?? 0,
        width,
        height,
        transform: layer.rotation ? `rotate(${layer.rotation}deg)` : 'none',
        transformOrigin: `${pivotX}px ${pivotY}px`,
      }}
      data-testid="transform-overlay"
      data-layer-id={layer.id}
    >
      {/* 1. Quad Outline */}
      {hasDistortion ? (
        <svg className={styles.distortedOutline} viewBox={`0 0 ${width} ${height}`}>
          <polygon
            points={`${c0.x},${c0.y} ${c1.x},${c1.y} ${c2.x},${c2.y} ${c3.x},${c3.y}`}
            fill="none"
            stroke="#3b82f6"
            strokeWidth="1.5"
            strokeDasharray={activeTransformMode ? '4 2' : 'none'}
          />
        </svg>
      ) : (
        <div className={styles.boundingOutline} />
      )}

      {/* 2. Drag surface inside bounding box to move object; double click commits */}
      <div
        className={styles.dragSurface}
        onPointerDown={(e) => handleHandlePointerDown(e, 'move')}
        onDoubleClick={() => onCommitTransform?.(true)}
        title="Drag inside to move object (Double-click to apply)"
        data-testid="transform-drag-surface"
      />

      {/* 3. Four Corner Handles (NW: 0, NE: 1, SE: 2, SW: 3) */}
      <div
        className={`${styles.handleSquare} ${hasDistortion ? '' : styles.handleNW}`}
        style={hasDistortion ? { left: c0.x - 4, top: c0.y - 4 } : undefined}
        onPointerDown={(e) => handleHandlePointerDown(e, 'nw', 0)}
        title={activeTransformMode === 'distort' ? 'Drag Corner Top-Left' : 'Resize Corner Top-Left (Hold Shift to unconstrain)'}
        data-handle="nw"
        data-testid="transform-handle-nw"
      />
      <div
        className={`${styles.handleSquare} ${hasDistortion ? '' : styles.handleNE}`}
        style={hasDistortion ? { left: c1.x - 4, top: c1.y - 4 } : undefined}
        onPointerDown={(e) => handleHandlePointerDown(e, 'ne', 1)}
        title={activeTransformMode === 'distort' ? 'Drag Corner Top-Right' : 'Resize Corner Top-Right (Hold Shift to unconstrain)'}
        data-handle="ne"
        data-testid="transform-handle-ne"
      />
      <div
        className={`${styles.handleSquare} ${hasDistortion ? '' : styles.handleSE}`}
        style={hasDistortion ? { left: c2.x - 4, top: c2.y - 4 } : undefined}
        onPointerDown={(e) => handleHandlePointerDown(e, 'se', 2)}
        title={activeTransformMode === 'distort' ? 'Drag Corner Bottom-Right' : 'Resize Corner Bottom-Right (Hold Shift to unconstrain)'}
        data-handle="se"
        data-testid="transform-handle-se"
      />
      <div
        className={`${styles.handleSquare} ${hasDistortion ? '' : styles.handleSW}`}
        style={hasDistortion ? { left: c3.x - 4, top: c3.y - 4 } : undefined}
        onPointerDown={(e) => handleHandlePointerDown(e, 'sw', 3)}
        title={activeTransformMode === 'distort' ? 'Drag Corner Bottom-Left' : 'Resize Corner Bottom-Left (Hold Shift to unconstrain)'}
        data-handle="sw"
        data-testid="transform-handle-sw"
      />

      {/* 4. Four Side Handles (N, E, S, W) */}
      {(!hasDistortion || activeTransformMode === 'skew') && (
        <>
          <div
            className={`${styles.handleSquare} ${styles.handleN}`}
            onPointerDown={(e) => handleHandlePointerDown(e, 'n')}
            title="Resize Top / Skew Horizontally"
            data-handle="n"
            data-testid="transform-handle-n"
          />
          <div
            className={`${styles.handleSquare} ${styles.handleE}`}
            onPointerDown={(e) => handleHandlePointerDown(e, 'e')}
            title="Resize Right / Skew Vertically"
            data-handle="e"
            data-testid="transform-handle-e"
          />
          <div
            className={`${styles.handleSquare} ${styles.handleS}`}
            onPointerDown={(e) => handleHandlePointerDown(e, 's')}
            title="Resize Bottom / Skew Horizontally"
            data-handle="s"
            data-testid="transform-handle-s"
          />
          <div
            className={`${styles.handleSquare} ${styles.handleW}`}
            onPointerDown={(e) => handleHandlePointerDown(e, 'w')}
            title="Resize Left / Skew Vertically"
            data-handle="w"
            data-testid="transform-handle-w"
          />
        </>
      )}

      {/* 5. 4 Corner Rotation Hover Zones just outside the 4 corner handles */}
      <div
        className={`${styles.rotateZone} ${styles.rotateZoneNW}`}
        onPointerDown={(e) => handleHandlePointerDown(e, 'rotate')}
        title="Rotate Object (Hold Shift for 15° steps)"
        data-testid="transform-rotate-zone-nw"
      />
      <div
        className={`${styles.rotateZone} ${styles.rotateZoneNE}`}
        onPointerDown={(e) => handleHandlePointerDown(e, 'rotate')}
        title="Rotate Object (Hold Shift for 15° steps)"
        data-testid="transform-rotate-zone-ne"
      />
      <div
        className={`${styles.rotateZone} ${styles.rotateZoneSE}`}
        onPointerDown={(e) => handleHandlePointerDown(e, 'rotate')}
        title="Rotate Object (Hold Shift for 15° steps)"
        data-testid="transform-rotate-zone-se"
      />
      <div
        className={`${styles.rotateZone} ${styles.rotateZoneSW}`}
        onPointerDown={(e) => handleHandlePointerDown(e, 'rotate')}
        title="Rotate Object (Hold Shift for 15° steps)"
        data-testid="transform-rotate-zone-sw"
      />

      {/* 6. Center Pivot Point (⌖) */}
      <div
        className={styles.pivotHandle}
        style={{ left: pivotX, top: pivotY }}
        onPointerDown={(e) => handleHandlePointerDown(e, 'pivot')}
        title="Center Pivot Point (Drag to reposition rotation/scale center)"
        data-testid="transform-pivot"
      >
        <div className={styles.pivotCrosshair} />
      </div>

      {/* 7. Circular Corner Radius Handles for Rectangle & Rounded Rect Shapes */}
      {isRectShape && !hasDistortion && (
        <>
          <div
            className={styles.radiusCircleHandle}
            style={{ left: Math.min(width / 2 - 6, radii.tl + 10), top: Math.min(height / 2 - 6, radii.tl + 10) }}
            onPointerDown={(e) => handleHandlePointerDown(e, 'radius', 0)}
            title="Drag to change Top-Left Corner Radius (Alt: single corner)"
            data-radius-handle="tl"
            data-testid="radius-handle-tl"
          />
          <div
            className={styles.radiusCircleHandle}
            style={{ left: Math.max(width / 2 + 6, width - radii.tr - 10), top: Math.min(height / 2 - 6, radii.tr + 10) }}
            onPointerDown={(e) => handleHandlePointerDown(e, 'radius', 1)}
            title="Drag to change Top-Right Corner Radius (Alt: single corner)"
            data-radius-handle="tr"
            data-testid="radius-handle-tr"
          />
          <div
            className={styles.radiusCircleHandle}
            style={{ left: Math.max(width / 2 + 6, width - radii.br - 10), top: Math.max(height / 2 + 6, height - radii.br - 10) }}
            onPointerDown={(e) => handleHandlePointerDown(e, 'radius', 2)}
            title="Drag to change Bottom-Right Corner Radius (Alt: single corner)"
            data-radius-handle="br"
            data-testid="radius-handle-br"
          />
          <div
            className={styles.radiusCircleHandle}
            style={{ left: Math.min(width / 2 - 6, radii.bl + 10), top: Math.max(height / 2 + 6, height - radii.bl - 10) }}
            onPointerDown={(e) => handleHandlePointerDown(e, 'radius', 3)}
            title="Drag to change Bottom-Left Corner Radius (Alt: single corner)"
            data-radius-handle="bl"
            data-testid="radius-handle-bl"
          />
        </>
      )}

      {/* 8. Live HUD Tooltip during interaction */}
      {hudInfo && (() => {
        const invZoom = 1 / Math.max(0.1, effZoom);
        return (
          <div
            className={styles.hudTooltip}
            data-testid="transform-hud-tooltip"
            style={{
              bottom: `${-(14 * invZoom)}px`,
              transform: `translateX(-50%) scale(${invZoom})`,
              transformOrigin: 'top center',
            }}
          >
            {hudInfo}
          </div>
        );
      })()}
    </div>
  );
}

export default TransformOverlay;

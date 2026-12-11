import { useState, useRef, useEffect } from 'react';
import { Layers } from 'lucide-react';
import { getCombinedLayersWorldBounds } from '../utils/layerBounds';
import styles from './MultiTransformOverlay.module.css';

export function MultiTransformOverlay({
  layers = [],
  zoom = 1,
  activeTransformMode = null,
  onUpdateLayers,
  onCommitTransform,
  onCancelTransform,
  onModifierClick,
  onSingleClick,
}) {
  const [, setDragState] = useState(null);
  const [hudInfo, setHudInfo] = useState(null);
  const dragRef = useRef(null);

  const effZoom = zoom || 1;

  // Compute tight combined bounding box from all active visible layers
  const combined = getCombinedLayersWorldBounds(layers);
  const minX = combined ? combined.minX : Math.min(...layers.map((l) => l.x ?? 0));
  const minY = combined ? combined.minY : Math.min(...layers.map((l) => l.y ?? 0));
  const maxX = combined ? combined.maxX : Math.max(...layers.map((l) => (l.x ?? 0) + (l.width ?? 100)));
  const maxY = combined ? combined.maxY : Math.max(...layers.map((l) => (l.y ?? 0) + (l.height ?? 100)));
  const boxW = Math.max(10, maxX - minX);
  const boxH = Math.max(10, maxY - minY);

  const pivotX = boxW / 2;
  const pivotY = boxH / 2;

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

  const handlePointerDown = (e, handleType) => {
    e.stopPropagation();
    e.preventDefault();

    const clientX = e.clientX !== undefined ? e.clientX : e.touches?.[0]?.clientX;
    const clientY = e.clientY !== undefined ? e.clientY : e.touches?.[0]?.clientY;
    if (clientX === undefined || clientY === undefined) return;

    const startBox = { x: minX, y: minY, w: boxW, h: boxH };
    const startLayers = layers.map((l) => ({
      id: l.id,
      x: l.x ?? 0,
      y: l.y ?? 0,
      w: l.width ?? 100,
      h: l.height ?? 100,
      rotation: l.rotation || 0,
      fontSize: l.fontSize,
      type: l.type,
      points: l.points ? JSON.parse(JSON.stringify(l.points)) : null,
    }));

    // Center of group in screen pixels for rotation
    const pivotCanvasX = startBox.x + startBox.w / 2;
    const pivotCanvasY = startBox.y + startBox.h / 2;
    const targetEl = e.currentTarget;
    const rect = targetEl.getBoundingClientRect();
    const pivotScreenX = handleType === 'rotate' ? rect.left + rect.width / 2 : clientX;
    const pivotScreenY = handleType === 'rotate' ? rect.top + rect.height / 2 + 24 * effZoom : clientY;
    const startAngle = Math.atan2(clientY - pivotScreenY, clientX - pivotScreenX);

    dragRef.current = {
      handleType,
      startClientX: clientX,
      startClientY: clientY,
      startBox,
      startLayers,
      pivotCanvasX,
      pivotCanvasY,
      pivotScreenX,
      pivotScreenY,
      startAngle,
      hasMoved: false,
    };
    setDragState({ handleType });

    const handlePointerMove = (moveEvt) => {
      if (!dragRef.current) return;
      if (moveEvt.cancelable) moveEvt.preventDefault();

      const curX = moveEvt.clientX !== undefined ? moveEvt.clientX : moveEvt.touches?.[0]?.clientX;
      const curY = moveEvt.clientY !== undefined ? moveEvt.clientY : moveEvt.touches?.[0]?.clientY;
      if (curX === undefined || curY === undefined) return;

      dragRef.current.hasMoved = true;
      const dx = (curX - dragRef.current.startClientX) / effZoom;
      const dy = (curY - dragRef.current.startClientY) / effZoom;

      const {
        handleType: type,
        startBox: sb,
        startLayers: sls,
        pivotCanvasX: pcX,
        pivotCanvasY: pcY,
        pivotScreenX: psX,
        pivotScreenY: psY,
        startAngle: sa,
      } = dragRef.current;

      if (type === 'move') {
        const updatesMap = {};
        sls.forEach((sl) => {
          updatesMap[sl.id] = {
            x: Math.round(sl.x + dx),
            y: Math.round(sl.y + dy),
          };
        });
        setHudInfo(`Move: ΔX ${Math.round(dx)}px, ΔY ${Math.round(dy)}px`);
        onUpdateLayers?.(updatesMap, false);
        return;
      }

      if (type === 'rotate') {
        let curAngle = Math.atan2(curY - psY, curX - psX);
        let dTheta = curAngle - sa;

        if (moveEvt.shiftKey) {
          const step = Math.PI / 12; // 15 deg
          dTheta = Math.round(dTheta / step) * step;
        }

        const updatesMap = {};
        sls.forEach((sl) => {
          const cx = sl.x + sl.w / 2;
          const cy = sl.y + sl.h / 2;
          const vx = cx - pcX;
          const vy = cy - pcY;
          const rx = vx * Math.cos(dTheta) - vy * Math.sin(dTheta);
          const ry = vx * Math.sin(dTheta) + vy * Math.cos(dTheta);
          const newCx = pcX + rx;
          const newCy = pcY + ry;

          updatesMap[sl.id] = {
            x: Math.round(newCx - sl.w / 2),
            y: Math.round(newCy - sl.h / 2),
            rotation: Math.round((((sl.rotation || 0) + (dTheta * 180) / Math.PI) % 360 + 360) % 360),
          };
        });
        const angleDeg = Math.round(((dTheta * 180) / Math.PI) * 10) / 10;
        setHudInfo(`∠ ${angleDeg > 0 ? '+' : ''}${angleDeg.toFixed(1)}°`);
        onUpdateLayers?.(updatesMap, false);
        return;
      }

      // Handle Resize
      let newX = sb.x;
      let newY = sb.y;
      let newW = sb.w;
      let newH = sb.h;

      const isCorner = ['nw', 'ne', 'se', 'sw'].includes(type);
      const isShift = Boolean(moveEvt.shiftKey);
      const isAlt = Boolean(moveEvt.altKey);
      // Corners proportional by default; Shift frees. Sides single-axis.
      const keepAspect = isCorner ? !isShift : isShift;

      if (type === 'se') {
        newW = Math.max(10, sb.w + dx);
        newH = Math.max(10, sb.h + dy);
        if (keepAspect) {
          const scale = Math.max(0.05, Math.max(newW / sb.w, newH / sb.h));
          newW = sb.w * scale;
          newH = sb.h * scale;
        }
      } else if (type === 'sw') {
        newW = Math.max(10, sb.w - dx);
        newH = Math.max(10, sb.h + dy);
        if (keepAspect) {
          const scale = Math.max(0.05, Math.max(newW / sb.w, newH / sb.h));
          newW = sb.w * scale;
          newH = sb.h * scale;
        }
        newX = sb.x + sb.w - newW;
      } else if (type === 'ne') {
        newW = Math.max(10, sb.w + dx);
        newH = Math.max(10, sb.h - dy);
        if (keepAspect) {
          const scale = Math.max(0.05, Math.max(newW / sb.w, newH / sb.h));
          newW = sb.w * scale;
          newH = sb.h * scale;
        }
        newY = sb.y + sb.h - newH;
      } else if (type === 'nw') {
        newW = Math.max(10, sb.w - dx);
        newH = Math.max(10, sb.h - dy);
        if (keepAspect) {
          const scale = Math.max(0.05, Math.max(newW / sb.w, newH / sb.h));
          newW = sb.w * scale;
          newH = sb.h * scale;
        }
        newX = sb.x + sb.w - newW;
        newY = sb.y + sb.h - newH;
      } else if (type === 'e') {
        newW = Math.max(10, sb.w + dx);
      } else if (type === 'w') {
        newW = Math.max(10, sb.w - dx);
        newX = sb.x + sb.w - newW;
      } else if (type === 's') {
        newH = Math.max(10, sb.h + dy);
      } else if (type === 'n') {
        newH = Math.max(10, sb.h - dy);
        newY = sb.y + sb.h - newH;
      }

      if (isAlt) {
        newX = Math.round(sb.x + sb.w / 2 - newW / 2);
        newY = Math.round(sb.y + sb.h / 2 - newH / 2);
      }

      const scaleX = newW / sb.w;
      const scaleY = newH / sb.h;

      setHudInfo(`W: ${Math.round(newW)}px  H: ${Math.round(newH)}px`);

      const updatesMap = {};
      sls.forEach((sl) => {
        const relX = sl.x - sb.x;
        const relY = sl.y - sb.y;
        const targetX = Math.round(newX + relX * scaleX);
        const targetY = Math.round(newY + relY * scaleY);
        const targetW = Math.max(5, Math.round(sl.w * scaleX));
        const targetH = Math.max(5, Math.round(sl.h * scaleY));

        const layerUpdate = {
          x: targetX,
          y: targetY,
          width: targetW,
          height: targetH,
        };
        if (sl.type === 'text' && sl.fontSize) {
          layerUpdate.fontSize = Math.max(6, Math.round(sl.fontSize * Math.min(scaleX, scaleY)));
        }
        if (sl.points && Array.isArray(sl.points)) {
          layerUpdate.points = sl.points.map((pt) => ({
            ...pt,
            x: Math.round(pt.x * scaleX),
            y: Math.round(pt.y * scaleY),
            cp1: pt.cp1 ? { x: Math.round(pt.cp1.x * scaleX), y: Math.round(pt.cp1.y * scaleY) } : undefined,
            cp2: pt.cp2 ? { x: Math.round(pt.cp2.x * scaleX), y: Math.round(pt.cp2.y * scaleY) } : undefined,
            cp1x: pt.cp1x !== undefined ? Math.round(pt.cp1x * scaleX) : undefined,
            cp1y: pt.cp1y !== undefined ? Math.round(pt.cp1y * scaleY) : undefined,
            cp2x: pt.cp2x !== undefined ? Math.round(pt.cp2x * scaleX) : undefined,
            cp2y: pt.cp2y !== undefined ? Math.round(pt.cp2y * scaleY) : undefined,
          }));
        }
        updatesMap[sl.id] = layerUpdate;
      });

      onUpdateLayers?.(updatesMap, false);
    };

    const handlePointerUp = (upEvt) => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('mouseup', handlePointerUp);
      window.removeEventListener('touchmove', handlePointerMove);
      window.removeEventListener('touchend', handlePointerUp);

      const finishedDrag = dragRef.current;
      dragRef.current = null;
      setDragState(null);
      setHudInfo(null);

      if (finishedDrag?.hasMoved) {
        onCommitTransform?.(false);
      } else if (
        finishedDrag?.handleType === 'move' &&
        upEvt &&
        !(upEvt.ctrlKey || upEvt.metaKey || upEvt.shiftKey) &&
        onSingleClick
      ) {
        onSingleClick(upEvt);
      }
      // NOTE: Free Transform remains active! Do NOT commit/close until Enter or toolbar Apply button.
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('mousemove', handlePointerMove, { passive: false });
    window.addEventListener('mouseup', handlePointerUp);
    window.addEventListener('touchmove', handlePointerMove, { passive: false });
    window.addEventListener('touchend', handlePointerUp);
  };

  return (
    <div
      className={styles.multiTransformOverlay}
      style={{
        left: minX,
        top: minY,
        width: boxW,
        height: boxH,
      }}
      data-testid="multi-transform-overlay"
    >
      <div className={styles.boundingOutline} data-testid="multi-selection-bounding-box" />

      {/* Group drag surface: drag anywhere inside to move all, double click commits */}
      <div
        className={styles.dragSurface}
        onPointerDown={(e) => {
          if ((e.ctrlKey || e.metaKey || e.shiftKey) && onModifierClick) {
            e.stopPropagation();
            e.preventDefault();
            onModifierClick(e);
            return;
          }
          handlePointerDown(e, 'move');
        }}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={() => onCommitTransform?.(true)}
        title="Drag to move all selected objects (Double-click to apply)"
        data-testid="multi-drag-surface"
      />

      {/* 8 Handles */}
      <div className={`${styles.handleSquare} ${styles.handleNW}`} onPointerDown={(e) => handlePointerDown(e, 'nw')} data-testid="transform-handle-nw" />
      <div className={`${styles.handleSquare} ${styles.handleN}`} onPointerDown={(e) => handlePointerDown(e, 'n')} data-testid="transform-handle-n" />
      <div className={`${styles.handleSquare} ${styles.handleNE}`} onPointerDown={(e) => handlePointerDown(e, 'ne')} data-testid="transform-handle-ne" />
      <div className={`${styles.handleSquare} ${styles.handleE}`} onPointerDown={(e) => handlePointerDown(e, 'e')} data-testid="transform-handle-e" />
      <div className={`${styles.handleSquare} ${styles.handleSE}`} onPointerDown={(e) => handlePointerDown(e, 'se')} data-testid="transform-handle-se" />
      <div className={`${styles.handleSquare} ${styles.handleS}`} onPointerDown={(e) => handlePointerDown(e, 's')} data-testid="transform-handle-s" />
      <div className={`${styles.handleSquare} ${styles.handleSW}`} onPointerDown={(e) => handlePointerDown(e, 'sw')} data-testid="transform-handle-sw" />
      <div className={`${styles.handleSquare} ${styles.handleW}`} onPointerDown={(e) => handlePointerDown(e, 'w')} data-testid="transform-handle-w" />

      {/* 4 Corner Rotation Hover Zones */}
      <div className={`${styles.rotateZone} ${styles.rotateZoneNW}`} onPointerDown={(e) => handlePointerDown(e, 'rotate')} title="Rotate All Objects (Hold Shift for 15° steps)" data-testid="transform-rotate-zone-nw" />
      <div className={`${styles.rotateZone} ${styles.rotateZoneNE}`} onPointerDown={(e) => handlePointerDown(e, 'rotate')} title="Rotate All Objects (Hold Shift for 15° steps)" data-testid="transform-rotate-zone-ne" />
      <div className={`${styles.rotateZone} ${styles.rotateZoneSE}`} onPointerDown={(e) => handlePointerDown(e, 'rotate')} title="Rotate All Objects (Hold Shift for 15° steps)" data-testid="transform-rotate-zone-se" />
      <div className={`${styles.rotateZone} ${styles.rotateZoneSW}`} onPointerDown={(e) => handlePointerDown(e, 'rotate')} title="Rotate All Objects (Hold Shift for 15° steps)" data-testid="transform-rotate-zone-sw" />

      {/* Pivot */}
      <div
        className={styles.pivotHandle}
        style={{ left: pivotX, top: pivotY }}
        title="Selection Pivot Point"
        data-testid="transform-pivot"
      >
        <div className={styles.pivotCrosshair} />
      </div>

      {/* HUD live tooltip */}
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

export default MultiTransformOverlay;

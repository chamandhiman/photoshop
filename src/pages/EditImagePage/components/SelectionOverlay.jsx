import React, { useState, useRef, useImperativeHandle, forwardRef, useEffect } from 'react';
import { computeLiveCombinedPreview } from '../utils/selectionUtils';

export const SelectionOverlay = React.memo(
  forwardRef(function SelectionOverlay(
    { activeSelection, zoom = 1, docWidth = 800, docHeight = 600, isCropTool = false, styles },
    ref
  ) {
    const [preview, setPreview] = useState(null);
    const rafRef = useRef(null);
    const pendingRef = useRef(null);

    useEffect(() => {
      return () => {
        if (rafRef.current) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      };
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        updatePreview(draftSel, opMode = 'replace', prevSelection = null) {
          pendingRef.current = { draftSel, opMode, prevSelection };
          if (rafRef.current) return;
          rafRef.current = requestAnimationFrame(() => {
            rafRef.current = null;
            const pending = pendingRef.current;
            if (!pending || !pending.draftSel) return;
            const { draftSel: dSel, opMode: mode, prevSelection: prev } = pending;
            if (mode === 'replace' || !prev) {
              setPreview({ mode: 'replace', shape: dSel });
            } else {
              const combined = computeLiveCombinedPreview(
                prev,
                dSel,
                mode,
                docWidth,
                docHeight,
                260
              );
              setPreview({ mode, combined, draftSel: dSel });
            }
          });
        },
        clearPreview() {
          pendingRef.current = null;
          if (rafRef.current) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
          }
          setPreview(null);
        },
      }),
      [docWidth, docHeight]
    );

    if (isCropTool || (!activeSelection && !preview)) {
      return null;
    }

    const antsStrokeW = 1.5 / Math.max(0.25, zoom);

    const renderAntsShape = (sel, keyPrefix) => {
      if (!sel) return null;
      if (sel.type === 'rect') {
        return (
          <g key={keyPrefix}>
            <rect
              x={sel.x}
              y={sel.y}
              width={sel.width}
              height={sel.height}
              fill="none"
              style={{ strokeWidth: antsStrokeW }}
              className={styles.marchingAntsOutline}
            />
            <rect
              x={sel.x}
              y={sel.y}
              width={sel.width}
              height={sel.height}
              fill="none"
              style={{ strokeWidth: antsStrokeW }}
              className={styles.marchingAntsOutlineDark}
            />
          </g>
        );
      }
      if (sel.type === 'ellipse') {
        return (
          <g key={keyPrefix}>
            <ellipse
              cx={sel.x + sel.width / 2}
              cy={sel.y + sel.height / 2}
              rx={sel.width / 2}
              ry={sel.height / 2}
              fill="none"
              style={{ strokeWidth: antsStrokeW }}
              className={styles.marchingAntsOutline}
            />
            <ellipse
              cx={sel.x + sel.width / 2}
              cy={sel.y + sel.height / 2}
              rx={sel.width / 2}
              ry={sel.height / 2}
              fill="none"
              style={{ strokeWidth: antsStrokeW }}
              className={styles.marchingAntsOutlineDark}
            />
          </g>
        );
      }
      if ((sel.type === 'lasso' || sel.type === 'polygon') && sel.points) {
        const pts = sel.points.map((p) => `${p.x},${p.y}`).join(' ');
        return (
          <g key={keyPrefix}>
            <polygon
              points={pts}
              fill="none"
              style={{ strokeWidth: antsStrokeW }}
              className={styles.marchingAntsOutline}
            />
            <polygon
              points={pts}
              fill="none"
              style={{ strokeWidth: antsStrokeW }}
              className={styles.marchingAntsOutlineDark}
            />
          </g>
        );
      }
      if ((sel.type === 'mask' || sel.type === 'wand') && sel.contourPath) {
        const dx = (sel.x || 0) - (sel.contourOriginX ?? sel.x ?? 0);
        const dy = (sel.y || 0) - (sel.contourOriginY ?? sel.y ?? 0);
        return (
          <g
            key={keyPrefix}
            transform={dx !== 0 || dy !== 0 ? `translate(${dx}, ${dy})` : undefined}
          >
            <path
              d={sel.contourPath}
              fill="none"
              style={{ strokeWidth: antsStrokeW }}
              className={styles.marchingAntsOutline}
            />
            <path
              d={sel.contourPath}
              fill="none"
              style={{ strokeWidth: antsStrokeW }}
              className={styles.marchingAntsOutlineDark}
            />
          </g>
        );
      }
      return null;
    };

    return (
      <svg
        data-testid="marching-ants-overlay"
        className={styles.marchingAntsSvg}
        aria-label="Active selection marching ants"
      >
        {preview ? (
          preview.mode === 'replace' ? (
            renderAntsShape(preview.shape, 'preview-replace')
          ) : (
            <>
              {preview.combined && preview.combined.contourPath && (
                <g
                  key="preview-combined"
                  transform={`translate(${preview.combined.originX}, ${preview.combined.originY}) scale(${1 / Math.max(0.01, preview.combined.scale)})`}
                >
                  <path
                    d={preview.combined.contourPath}
                    fill="none"
                    vectorEffect="non-scaling-stroke"
                    style={{ strokeWidth: 1.5 }}
                    className={styles.marchingAntsOutline}
                  />
                  <path
                    d={preview.combined.contourPath}
                    fill="none"
                    vectorEffect="non-scaling-stroke"
                    style={{ strokeWidth: 1.5 }}
                    className={styles.marchingAntsOutlineDark}
                  />
                </g>
              )}
              {preview.draftSel && renderAntsShape(preview.draftSel, 'preview-draft')}
            </>
          )
        ) : (
          renderAntsShape(activeSelection, 'active')
        )}
      </svg>
    );
  })
);

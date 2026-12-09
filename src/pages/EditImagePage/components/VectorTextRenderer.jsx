import { useState, useEffect, useRef } from 'react';
import {
  computeVerticalTextLayout,
  computePathTextLayout,
  computeShapeTextLayout,
  computeWarpedTextLayout,
  generateParametricPathPoints,
  getShapeDocPoints,
  segmentGraphemes,
} from '../utils/typographyEngine';
import { generateSvgPath } from '../utils/vectorPathUtils';
import { useTransliterationInput } from '../hooks/useTransliterationInput';
import { TransliterationPopup } from './TransliterationPopup';
import { isRtlLanguage } from '../utils/transliterationEngine';

/**
 * VectorTextRenderer
 * Renders Vertical Type, Type-on-Path, Text-Inside-Shape, and Warped Text
 * as editable vector SVG text on the canvas stage, with live blinking caret
 * and full IME/Unicode support during editing.
 */
export function VectorTextRenderer({
  layer,
  allLayers = [],
  isEditing = false,
  isSelected = false,
  onStartEdit,
  onChangeText,
  onFinishEdit,
  onCancelEdit,
  canvasWidth = 800,
  canvasHeight = 600,
  inputLanguage = 'en',
}) {
  const inputRef = useRef(null);
  const mountedAtRef = useRef(Date.now());
  const [caretIndex, setCaretIndex] = useState((layer.text || '').length);

  const translit = useTransliterationInput({
    inputLanguage,
    inputRef,
    onCommitText: (val) => {
      onChangeText?.(val);
    },
  });

  useEffect(() => {
    if (isEditing && inputRef.current) {
      mountedAtRef.current = Date.now();
      inputRef.current.focus();
      const len = (layer.text || '').length;
      setCaretIndex(len);
    }
  }, [isEditing]);

  const textMode = layer.textMode || (layer.orientation === 'vertical' ? 'vertical' : 'horizontal');
  const hasWarp = Boolean(layer.warp?.style && layer.warp.style !== 'none');
  const effectiveColor = layer.styles?.colorOverlay?.enabled
    ? layer.styles.colorOverlay.color
    : layer.color || '#000000';

  const fontFamily = `"${layer.fontFamily || 'Poppins'}", "Noto Sans Devanagari", "Noto Sans Gurmukhi", sans-serif`;
  const fontWeight = layer.fontWeight || 'bold';
  const fontStyle = layer.fontStyle || 'normal';
  const textDecoration = [
    layer.underline ? 'underline' : '',
    layer.strikethrough ? 'line-through' : '',
  ]
    .filter(Boolean)
    .join(' ') || 'none';

  const renderLinkedTextarea = () => {
    if (!isEditing) return null;
    return (
      <>
        <textarea
          ref={inputRef}
          autoFocus
          data-text-editor="true"
          data-testid="inline-text-editor"
          dir={isRtlLanguage(inputLanguage) ? 'rtl' : 'ltr'}
          value={layer.text || ''}
          onChange={(e) => {
            setCaretIndex(e.target.selectionStart ?? e.target.value.length);
            translit.handleChangeWithTransliteration(e);
          }}
          onCompositionStart={translit.handleCompositionStart}
          onCompositionEnd={translit.handleCompositionEnd}
          onSelect={(e) => {
            setCaretIndex(e.target.selectionStart ?? 0);
            translit.handleSelectOrClickCaret(e);
          }}
          onKeyUp={(e) => setCaretIndex(e.target.selectionStart ?? 0)}
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            translit.handleSelectOrClickCaret(e);
          }}
          onBlur={(e) => {
            if (Date.now() - mountedAtRef.current < 250) {
              inputRef.current?.focus();
              return;
            }
            const rel = e.relatedTarget;
            if (
              rel &&
              (rel.closest('[data-testid="contextual-toolbar"]') ||
                rel.closest('[data-testid="properties-panel"]') ||
                rel.closest('[data-testid="warp-text-modal"]') ||
                rel.closest('[data-testid="transliteration-popup"]'))
            ) {
              return;
            }
            translit.clearSuggestions();
            onFinishEdit?.();
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (translit.handleKeyDownWithTransliteration(e)) {
              return;
            }
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault();
              translit.clearSuggestions();
              onFinishEdit?.();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              translit.clearSuggestions();
              onCancelEdit?.();
            }
          }}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: '100%',
            height: '100%',
            opacity: 0.01,
            color: 'transparent',
            background: 'transparent',
            border: 'none',
            outline: 'none',
            resize: 'none',
            zIndex: 20,
          }}
        />
        <TransliterationPopup
          suggestions={translit.suggestions}
          activeIndex={translit.activeIndex}
          anchorRect={translit.anchorRect}
          inputLanguage={inputLanguage}
          onSelectSuggestion={(val) => translit.commitSuggestion(val, false)}
        />
      </>
    );
  };

  // 1. TYPE ON A PATH (Full-canvas coordinate space relative to layer)
  if (textMode === 'path') {
    const lx = layer.x || 0;
    const ly = layer.y || 0;
    const targetShape =
      allLayers.find((l) => l.id === layer.pathLayerId) ||
      (Array.isArray(layer.pathPoints) && layer.pathPoints.length >= 2
        ? { x: 0, y: 0, points: layer.pathPoints }
        : null);

    let docPts;
    let closed;
    if (targetShape) {
      docPts = getShapeDocPoints(targetShape);
      closed = layer.pathClosed !== undefined ? layer.pathClosed : true;
    } else {
      const cx = lx + (layer.width || 220) / 2;
      const cy = ly + (layer.height || 220) / 2;
      const param = generateParametricPathPoints(layer, cx, cy);
      docPts = param.points;
      closed = param.closed;
    }
    const { glyphs } = computePathTextLayout(layer.text || '', docPts, closed, layer);
    const pathD = docPts.length >= 2 ? generateSvgPath(docPts, closed) : '';

    const ext = layer.extrusion3D?.enabled ? layer.extrusion3D : null;
    const extDepth = ext ? Math.max(1, Math.min(36, Math.round(ext.depth ?? 12))) : 0;
    const extRad = ext ? ((ext.angle ?? 135) * Math.PI) / 180 : 0;
    const extStepX = ext ? Math.cos(extRad) * 0.9 : 0;
    const extStepY = ext ? Math.sin(extRad) * 0.9 : 0;
    const extColor = ext?.color || '#3b0764';

    const gradId = `vtext-grad-${layer.id}`;
    const mat = ext?.material || 'standard';
    const hasGrad = Boolean(layer.styles?.gradientOverlay?.enabled || (ext && mat !== 'standard'));
    const gradFill = hasGrad ? `url(#${gradId})` : effectiveColor;

    return (
      <div
        data-text-content="true"
        data-text-mode="path"
        onDoubleClick={(e) => {
          e.stopPropagation();
          onStartEdit?.(e);
        }}
        style={{ position: 'relative', width: '100%', height: '100%', overflow: 'visible', userSelect: 'none' }}
      >
        {renderLinkedTextarea()}
        <svg
          width={canvasWidth}
          height={canvasHeight}
          viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
          style={{
            position: 'absolute',
            left: -lx,
            top: -ly,
            overflow: 'visible',
            pointerEvents: 'none',
          }}
        >
          {hasGrad && (
            <defs>
              <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
                {layer.styles?.gradientOverlay?.enabled ? (
                  <>
                    <stop offset="0%" stopColor={layer.styles.gradientOverlay.color1 || '#873bfa'} />
                    <stop offset="100%" stopColor={layer.styles.gradientOverlay.color2 || '#ec4899'} />
                  </>
                ) : mat === 'gold' ? (
                  <>
                    <stop offset="0%" stopColor="#fef08a" />
                    <stop offset="50%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#b45309" />
                  </>
                ) : mat === 'chrome' ? (
                  <>
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="48%" stopColor="#94a3b8" />
                    <stop offset="52%" stopColor="#1e293b" />
                    <stop offset="100%" stopColor="#e2e8f0" />
                  </>
                ) : mat === 'stone' ? (
                  <>
                    <stop offset="0%" stopColor="#cbd5e1" />
                    <stop offset="50%" stopColor="#64748b" />
                    <stop offset="100%" stopColor="#334155" />
                  </>
                ) : mat === 'plastic' ? (
                  <>
                    <stop offset="0%" stopColor="#f3e8ff" />
                    <stop offset="45%" stopColor="#a855f7" />
                    <stop offset="100%" stopColor="#6b21a8" />
                  </>
                ) : (
                  <>
                    <stop offset="0%" stopColor="#f8fafc" />
                    <stop offset="55%" stopColor="#cbd5e1" />
                    <stop offset="100%" stopColor="#64748b" />
                  </>
                )}
              </linearGradient>
            </defs>
          )}
          {(isSelected || isEditing) && pathD && (
            <path
              d={pathD}
              fill="none"
              stroke="rgba(59, 130, 246, 0.7)"
              strokeWidth="1.25"
              strokeDasharray="4 3"
            />
          )}
          {ext &&
            Array.from({ length: extDepth }, (_, stepIdx) => {
              const depthIdx = extDepth - stepIdx;
              return glyphs.map((g, idx) => (
                <text
                  key={`pg-ext-${depthIdx}-${idx}`}
                  x={0}
                  y={0}
                  fill={extColor}
                  fontFamily={fontFamily}
                  fontSize={g.fontSize}
                  fontWeight={fontWeight}
                  fontStyle={fontStyle}
                  textAnchor="middle"
                  dominantBaseline="central"
                  transform={`translate(${g.x + extStepX * depthIdx}, ${g.y + extStepY * depthIdx}) rotate(${g.angleDeg}) scale(${g.scaleX}, ${g.scaleY})`}
                >
                  {g.char}
                </text>
              ));
            })}
          {glyphs.map((g, idx) => (
            <text
              key={`pg-${idx}`}
              x={0}
              y={0}
              fill={gradFill}
              fontFamily={fontFamily}
              fontSize={g.fontSize}
              fontWeight={fontWeight}
              fontStyle={fontStyle}
              textDecoration={textDecoration}
              textAnchor="middle"
              dominantBaseline="central"
              transform={`translate(${g.x}, ${g.y}) rotate(${g.angleDeg}) scale(${g.scaleX}, ${g.scaleY})`}
              stroke={layer.strokeWidth > 0 ? layer.strokeColor : 'none'}
              strokeWidth={layer.strokeWidth > 0 ? layer.strokeWidth : 0}
              paintOrder="stroke fill"
            >
              {g.char}
            </text>
          ))}
        </svg>
      </div>
    );
  }

  // 2. TEXT INSIDE SHAPE
  if (textMode === 'shape') {
    const targetShape = allLayers.find((l) => l.id === layer.shapeLayerId);
    const docPts = targetShape ? getShapeDocPoints(targetShape) : layer.shapePoints || [];
    const { lines } = computeShapeTextLayout(layer.text || '', docPts, layer);
    const lx = layer.x || 0;
    const ly = layer.y || 0;
    const pathD = docPts.length >= 2 ? generateSvgPath(docPts, true) : '';

    return (
      <div
        data-text-content="true"
        data-text-mode="shape"
        onDoubleClick={(e) => {
          e.stopPropagation();
          onStartEdit?.(e);
        }}
        style={{ position: 'relative', width: '100%', height: '100%', overflow: 'visible', userSelect: 'none' }}
      >
        {renderLinkedTextarea()}
        <svg
          width={canvasWidth}
          height={canvasHeight}
          viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
          style={{
            position: 'absolute',
            left: -lx,
            top: -ly,
            overflow: 'visible',
            pointerEvents: 'none',
          }}
        >
          {(isSelected || isEditing) && pathD && (
            <path
              d={pathD}
              fill="none"
              stroke="rgba(59, 130, 246, 0.7)"
              strokeWidth="1.25"
              strokeDasharray="4 3"
            />
          )}
          {lines.map((line, idx) => (
            <text
              key={`sl-${idx}`}
              x={line.x}
              y={line.y}
              fill={effectiveColor}
              fontFamily={fontFamily}
              fontSize={layer.fontSize || 24}
              fontWeight={fontWeight}
              fontStyle={fontStyle}
              textDecoration={textDecoration}
              dominantBaseline="central"
              stroke={layer.strokeWidth > 0 ? layer.strokeColor : 'none'}
              strokeWidth={layer.strokeWidth > 0 ? layer.strokeWidth : 0}
              paintOrder="stroke fill"
            >
              {line.text}
            </text>
          ))}
        </svg>
      </div>
    );
  }

  // 3. VERTICAL TYPE (Top-to-bottom upright graphemes + blinking caret)
  if (textMode === 'vertical') {
    const layout = computeVerticalTextLayout(layer.text || '', layer);
    const glyphs = hasWarp
      ? computeWarpedTextLayout(layer.text || '', layer).glyphs
      : layout.glyphs;

    const w = Math.max(layer.width || layout.width, layout.width);
    const h = Math.max(layer.height || layout.height, layout.height);

    // Map caretIndex (UTF-16 code units) to grapheme index
    const prefix = (layer.text || '').slice(0, caretIndex);
    const caretGraphemeIdx = segmentGraphemes(prefix.replace(/\n/g, '')).length;
    const targetGlyph = glyphs[Math.max(0, Math.min(glyphs.length - 1, caretGraphemeIdx - 1))];
    const caretX = targetGlyph ? targetGlyph.x : w / 2;
    const caretY = targetGlyph
      ? caretGraphemeIdx === 0
        ? targetGlyph.y - layout.charStepY * 0.45
        : targetGlyph.y + layout.charStepY * 0.48
      : 16;

    return (
      <div
        data-text-content="true"
        data-text-mode="vertical"
        onDoubleClick={(e) => {
          e.stopPropagation();
          onStartEdit?.(e);
        }}
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          overflow: 'visible',
          userSelect: 'none',
          backgroundColor: layer.bgColor && layer.bgColor !== 'transparent' ? layer.bgColor : 'transparent',
          border: isEditing ? '1px dashed rgba(59, 130, 246, 0.85)' : 'none',
        }}
      >
        {renderLinkedTextarea()}
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ overflow: 'visible', display: 'block', pointerEvents: 'none' }}>
          {glyphs.map((g, idx) => (
            <text
              key={`vg-${idx}`}
              x={0}
              y={0}
              fill={effectiveColor}
              fontFamily={fontFamily}
              fontSize={g.fontSize}
              fontWeight={fontWeight}
              fontStyle={fontStyle}
              textDecoration={textDecoration}
              textAnchor="middle"
              dominantBaseline="central"
              transform={`translate(${g.x}, ${g.y}) rotate(${g.angleDeg || 0}) scale(${g.scaleX}, ${g.scaleY})`}
              stroke={layer.strokeWidth > 0 ? layer.strokeColor : 'none'}
              strokeWidth={layer.strokeWidth > 0 ? layer.strokeWidth : 0}
              paintOrder="stroke fill"
            >
              {g.char}
            </text>
          ))}
          {isEditing && (
            <line
              x1={caretX - 10}
              y1={caretY}
              x2={caretX + 10}
              y2={caretY}
              stroke={effectiveColor}
              strokeWidth="2"
              data-testid="vertical-text-caret"
            >
              <animate attributeName="opacity" values="1;0;1" dur="1s" repeatCount="indefinite" />
            </line>
          )}
        </svg>
      </div>
    );
  }

  // 4. WARPED HORIZONTAL TEXT (or advanced typography horizontal text / 3D extrusion)
  const warped = computeWarpedTextLayout(layer.text || '', layer);
  const w = layer.width || 220;
  const h = layer.height || 80;
  const ext = layer.extrusion3D?.enabled ? layer.extrusion3D : null;
  const extDepth = ext ? Math.max(1, Math.min(36, Math.round(ext.depth ?? 12))) : 0;
  const extRad = ext ? ((ext.angle ?? 135) * Math.PI) / 180 : 0;
  const extStepX = ext ? Math.cos(extRad) * 0.9 : 0;
  const extStepY = ext ? Math.sin(extRad) * 0.9 : 0;
  const extColor = ext?.color || '#3b0764';
  const gradId = `vwarp-grad-${layer.id}`;
  const mat = ext?.material || 'standard';
  const hasGrad = Boolean(layer.styles?.gradientOverlay?.enabled || (ext && mat !== 'standard'));
  const gradFill = hasGrad ? `url(#${gradId})` : effectiveColor;

  return (
    <div
      data-text-content="true"
      data-text-mode={hasWarp ? 'warped' : 'horizontal'}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onStartEdit?.(e);
      }}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'visible',
        userSelect: 'none',
      }}
    >
      {renderLinkedTextarea()}
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ overflow: 'visible', display: 'block', pointerEvents: 'none' }}>
        {hasGrad && (
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
              {layer.styles?.gradientOverlay?.enabled ? (
                <>
                  <stop offset="0%" stopColor={layer.styles.gradientOverlay.color1 || '#873bfa'} />
                  <stop offset="100%" stopColor={layer.styles.gradientOverlay.color2 || '#ec4899'} />
                </>
              ) : mat === 'gold' ? (
                <>
                  <stop offset="0%" stopColor="#fef08a" />
                  <stop offset="50%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#b45309" />
                </>
              ) : mat === 'chrome' ? (
                <>
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="48%" stopColor="#94a3b8" />
                  <stop offset="52%" stopColor="#1e293b" />
                  <stop offset="100%" stopColor="#e2e8f0" />
                </>
              ) : mat === 'stone' ? (
                <>
                  <stop offset="0%" stopColor="#cbd5e1" />
                  <stop offset="50%" stopColor="#64748b" />
                  <stop offset="100%" stopColor="#334155" />
                </>
              ) : mat === 'plastic' ? (
                <>
                  <stop offset="0%" stopColor="#f3e8ff" />
                  <stop offset="45%" stopColor="#a855f7" />
                  <stop offset="100%" stopColor="#6b21a8" />
                </>
              ) : (
                <>
                  <stop offset="0%" stopColor="#f8fafc" />
                  <stop offset="55%" stopColor="#cbd5e1" />
                  <stop offset="100%" stopColor="#64748b" />
                </>
              )}
            </linearGradient>
          </defs>
        )}
        {ext &&
          Array.from({ length: extDepth }, (_, stepIdx) => {
            const depthIdx = extDepth - stepIdx;
            return warped.glyphs.map((g, idx) => (
              <text
                key={`wg-ext-${depthIdx}-${idx}`}
                x={0}
                y={0}
                fill={extColor}
                fontFamily={fontFamily}
                fontSize={g.fontSize}
                fontWeight={fontWeight}
                fontStyle={fontStyle}
                textAnchor="middle"
                dominantBaseline="alphabetic"
                transform={`translate(${g.x + extStepX * depthIdx}, ${g.y + extStepY * depthIdx}) rotate(${g.angleDeg}) scale(${g.scaleX}, ${g.scaleY})`}
              >
                {g.char}
              </text>
            ));
          })}
        {warped.glyphs.map((g, idx) => (
          <text
            key={`wg-${idx}`}
            x={0}
            y={0}
            fill={gradFill}
            fontFamily={fontFamily}
            fontSize={g.fontSize}
            fontWeight={fontWeight}
            fontStyle={fontStyle}
            textDecoration={textDecoration}
            textAnchor="middle"
            dominantBaseline="alphabetic"
            transform={`translate(${g.x}, ${g.y}) rotate(${g.angleDeg}) scale(${g.scaleX}, ${g.scaleY})`}
            stroke={layer.strokeWidth > 0 ? layer.strokeColor : 'none'}
            strokeWidth={layer.strokeWidth > 0 ? layer.strokeWidth : 0}
            paintOrder="stroke fill"
          >
            {g.char}
          </text>
        ))}
      </svg>
    </div>
  );
}

export default VectorTextRenderer;


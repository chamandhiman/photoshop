import React, { useLayoutEffect, useRef } from 'react';
import {
  splitRunsByParagraph,
  extractBaseCharStyle,
  extractBaseParagraphStyle,
} from '../utils/richTextUtils';

/**
 * Extracts plain-text string (with '\n' between paragraph blocks) from a contentEditable root.
 */
export function extractPlainTextFromEditable(rootEl) {
  if (!rootEl) return '';
  const blocks = Array.from(rootEl.children);
  if (blocks.length === 0) {
    return (rootEl.textContent || '').replace(/\u200b/g, '');
  }
  return blocks
    .map((block) => {
      let text = '';
      const walk = (node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          text += node.nodeValue || '';
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          if (node.getAttribute('data-list-marker') === 'true') return;
          if (node.tagName === 'BR') return;
          node.childNodes.forEach(walk);
        }
      };
      walk(block);
      return text.replace(/\u200b/g, '');
    })
    .join('\n');
}

/**
 * Computes plain-text [start, end] selection offsets inside `rootEl`.
 */
export function getPlainTextSelectionOffsets(rootEl) {
  if (!rootEl || typeof window === 'undefined') return { start: 0, end: 0 };
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return { start: 0, end: 0 };
  const range = sel.getRangeAt(0);
  if (!rootEl.contains(range.startContainer) || !rootEl.contains(range.endContainer)) {
    return { start: 0, end: 0 };
  }

  const blocks = Array.from(rootEl.children);
  const offsetForPoint = (targetNode, targetOffset) => {
    let total = 0;
    let found = false;

    const visit = (node) => {
      if (found) return;
      if (node === targetNode) {
        if (node.nodeType === Node.TEXT_NODE) {
          const slice = (node.nodeValue || '').slice(0, targetOffset).replace(/\u200b/g, '');
          total += slice.length;
          found = true;
          return;
        }
        // Element node: count children before targetOffset
        const children = Array.from(node.childNodes);
        for (let i = 0; i < Math.min(targetOffset, children.length); i++) {
          visit(children[i]);
          if (found) return;
        }
        found = true;
        return;
      }
      if (node.nodeType === Node.TEXT_NODE) {
        total += (node.nodeValue || '').replace(/\u200b/g, '').length;
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        if (node.getAttribute('data-list-marker') === 'true') return;
        node.childNodes.forEach(visit);
      }
    };

    if (blocks.length === 0) {
      visit(rootEl);
      return total;
    }

    for (let b = 0; b < blocks.length; b++) {
      if (b > 0) total += 1; // '\n'
      visit(blocks[b]);
      if (found) break;
    }
    return total;
  };

  const a = offsetForPoint(range.startContainer, range.startOffset);
  const b = offsetForPoint(range.endContainer, range.endOffset);
  return { start: Math.min(a, b), end: Math.max(a, b) };
}

/**
 * Restores plain-text [start, end] DOM selection inside `rootEl`.
 */
export function restorePlainTextSelection(rootEl, start, end) {
  if (!rootEl || typeof window === 'undefined') return;
  const sel = window.getSelection();
  if (!sel) return;

  const blocks = Array.from(rootEl.children);
  const locate = (targetPos) => {
    let remaining = Math.max(0, targetPos);
    let lastTextNode = null;

    const findInNode = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const raw = node.nodeValue || '';
        const cleanLen = raw.replace(/\u200b/g, '').length;
        lastTextNode = node;
        if (remaining <= cleanLen) {
          // Map clean offset to raw offset
          let rawIdx = 0;
          let cleanCount = 0;
          while (rawIdx < raw.length && cleanCount < remaining) {
            if (raw[rawIdx] !== '\u200b') cleanCount++;
            rawIdx++;
          }
          return { node, offset: rawIdx };
        }
        remaining -= cleanLen;
        return null;
      }
      if (node.nodeType === Node.ELEMENT_NODE) {
        if (node.getAttribute('data-list-marker') === 'true') return null;
        for (let i = 0; i < node.childNodes.length; i++) {
          const res = findInNode(node.childNodes[i]);
          if (res) return res;
        }
      }
      return null;
    };

    if (blocks.length === 0) {
      const res = findInNode(rootEl);
      if (res) return res;
      return lastTextNode
        ? { node: lastTextNode, offset: (lastTextNode.nodeValue || '').length }
        : { node: rootEl, offset: 0 };
    }

    for (let b = 0; b < blocks.length; b++) {
      const res = findInNode(blocks[b]);
      if (res) return res;
      if (b < blocks.length - 1) {
        if (remaining === 0) {
          return lastTextNode
            ? { node: lastTextNode, offset: (lastTextNode.nodeValue || '').length }
            : { node: blocks[b], offset: blocks[b].childNodes.length };
        }
        remaining -= 1; // '\n'
      }
    }

    return lastTextNode
      ? { node: lastTextNode, offset: (lastTextNode.nodeValue || '').length }
      : { node: rootEl, offset: rootEl.childNodes.length };
  };

  try {
    const p1 = locate(start);
    const p2 = locate(end);
    const range = document.createRange();
    range.setStart(p1.node, p1.offset);
    range.setEnd(p2.node, p2.offset);
    sel.removeAllRanges();
    sel.addRange(range);
  } catch {
    // Ignore invalid range errors during unmount
  }
}

function buildRunStyle(style, layer) {
  const baseFontSize = Number(style.fontSize) || 32;
  const effectiveFontSize =
    style.superscript || style.subscript
      ? Math.round(baseFontSize * 0.62 * 10) / 10
      : style.smallCaps
        ? Math.round(baseFontSize * 0.8 * 10) / 10
        : baseFontSize;

  const hScale = (Number(style.horizontalScale) || 100) / 100;
  const vScale = (Number(style.verticalScale) || 100) / 100;
  const hasScale = Math.abs(hScale - 1) > 0.005 || Math.abs(vScale - 1) > 0.005;

  let topOffset = -(Number(style.baselineShift) || 0);
  if (style.superscript) topOffset -= baseFontSize * 0.32;
  else if (style.subscript) topOffset += baseFontSize * 0.18;

  const textDecoration =
    [style.underline ? 'underline' : '', style.strikethrough ? 'line-through' : '']
      .filter(Boolean)
      .join(' ') || 'none';

  const effectiveColor = layer.styles?.colorOverlay?.enabled
    ? layer.styles.colorOverlay.color
    : style.color || '#000000';

  const css = {
    fontFamily: style.fontFamily
      ? `"${style.fontFamily}", "Noto Sans Devanagari", "Noto Sans Gurmukhi", sans-serif`
      : 'sans-serif',
    fontSize: `${effectiveFontSize}px`,
    fontWeight: style.fontWeight ?? 'normal',
    fontStyle: style.fontStyle || 'normal',
    textDecoration,
    color: effectiveColor,
    letterSpacing: `${style.letterSpacing || 0}px`,
    wordSpacing: `${style.wordSpacing || 0}px`,
    WebkitTextStroke:
      style.strokeWidth > 0 ? `${style.strokeWidth}px ${style.strokeColor || '#000000'}` : 'none',
    position: topOffset !== 0 ? 'relative' : undefined,
    top: topOffset !== 0 ? `${topOffset}px` : undefined,
    display: hasScale ? 'inline-block' : undefined,
    transform: hasScale ? `scale(${hScale}, ${vScale})` : undefined,
    transformOrigin: hasScale ? 'left baseline' : undefined,
    fontVariant: style.smallCaps ? 'small-caps' : undefined,
  };

  if (layer.styles?.gradientOverlay?.enabled) {
    css.background = `linear-gradient(${layer.styles.gradientOverlay.angle ?? 90}deg, ${layer.styles.gradientOverlay.color1 || '#873bfa'}, ${layer.styles.gradientOverlay.color2 || '#ec4899'})`;
    css.WebkitBackgroundClip = 'text';
    css.WebkitTextFillColor = 'transparent';
  }

  return css;
}

export function RichTextDisplay({ layer, className, onDoubleClick }) {
  const paragraphs = splitRunsByParagraph(layer);
  const baseChar = extractBaseCharStyle(layer);
  const basePara = extractBaseParagraphStyle(layer);

  return (
    <div
      data-text-content="true"
      className={className}
      onDoubleClick={onDoubleClick}
      style={{
        backgroundColor:
          layer.bgColor && layer.bgColor !== 'transparent' ? layer.bgColor : 'transparent',
        textShadow:
          layer.shadowBlur > 0
            ? `${layer.shadowOffsetX}px ${layer.shadowOffsetY}px ${layer.shadowBlur}px ${layer.shadowColor}`
            : 'none',
        whiteSpace: layer.autoWidth ? 'pre' : 'pre-wrap',
        wordBreak: layer.autoWidth ? 'normal' : 'break-word',
        overflowWrap: layer.autoWidth ? 'normal' : 'break-word',
        userSelect: 'none',
      }}
    >
      {paragraphs.map((para) => {
        const ps = { ...basePara, ...(para.style || {}) };
        return (
          <div
            key={para.index}
            dir={ps.direction || 'ltr'}
            style={{
              textAlign: ps.align || 'left',
              lineHeight: ps.lineHeight || 1.2,
              marginTop: `${ps.spaceBefore || 0}px`,
              marginBottom: `${ps.spaceAfter || 0}px`,
              paddingLeft: `${ps.leftIndent || 0}px`,
              paddingRight: `${ps.rightIndent || 0}px`,
              textIndent: `${ps.firstLineIndent || 0}px`,
              minHeight: `${Math.round((baseChar.fontSize || 32) * (ps.lineHeight || 1.2))}px`,
            }}
          >
            {(ps.listType === 'bullet' || ps.listType === 'number') && (
              <span
                data-list-marker="true"
                style={{
                  ...buildRunStyle(para.runs[0]?.style || baseChar, layer),
                  marginRight: '4px',
                  userSelect: 'none',
                }}
              >
                {ps.listType === 'bullet' ? '•' : `${para.index + 1}.`}
              </span>
            )}
            {para.runs.length === 0 ? (
              <br />
            ) : (
              para.runs.map((run, rIdx) => {
                const st = { ...baseChar, ...(run.style || {}) };
                const txt = st.allCaps ? run.text.toUpperCase() : run.text;
                return (
                  <span key={rIdx} style={buildRunStyle(st, layer)}>
                    {txt}
                  </span>
                );
              })
            )}
          </div>
        );
      })}
    </div>
  );
}

function buildParagraphDomNodes(layer) {
  const paragraphs = splitRunsByParagraph(layer);
  const baseChar = extractBaseCharStyle(layer);
  const basePara = extractBaseParagraphStyle(layer);

  return paragraphs.map((para) => {
    const ps = { ...basePara, ...(para.style || {}) };
    const pDiv = document.createElement('div');
    pDiv.setAttribute('dir', ps.direction || 'ltr');
    pDiv.style.textAlign = ps.align || 'left';
    pDiv.style.lineHeight = String(ps.lineHeight || 1.2);
    pDiv.style.marginTop = `${ps.spaceBefore || 0}px`;
    pDiv.style.marginBottom = `${ps.spaceAfter || 0}px`;
    pDiv.style.paddingLeft = `${ps.leftIndent || 0}px`;
    pDiv.style.paddingRight = `${ps.rightIndent || 0}px`;
    pDiv.style.textIndent = `${ps.firstLineIndent || 0}px`;
    pDiv.style.minHeight = `${Math.round((baseChar.fontSize || 32) * (ps.lineHeight || 1.2))}px`;

    if (para.runs.length === 0) {
      const span = document.createElement('span');
      span.textContent = '\u200b';
      pDiv.appendChild(span);
    } else {
      para.runs.forEach((run) => {
        const st = { ...baseChar, ...(run.style || {}) };
        const txt = st.allCaps ? run.text.toUpperCase() : run.text;
        const span = document.createElement('span');
        const css = buildRunStyle(st, layer);
        Object.entries(css).forEach(([k, v]) => {
          if (v !== undefined) {
            span.style[k] = String(v);
          }
        });
        span.textContent = txt;
        pDiv.appendChild(span);
      });
    }
    return pDiv;
  });
}

export function RichTextEditable({
  layer,
  selectionRef,
  onSelectionChange,
  onChangeText,
  onFinishEdit,
  onCancelEdit,
  editorRef,
  className,
}) {
  const localRef = useRef(null);
  const mountedAtRef = useRef(Date.now());
  const isFirstMountRef = useRef(true);

  useLayoutEffect(() => {
    const el = localRef.current;
    if (!el) return;
    if (editorRef) editorRef.current = el;

    const nodes = buildParagraphDomNodes(layer);
    el.replaceChildren(...nodes);

    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      mountedAtRef.current = Date.now();
      const activeEl = document.activeElement;
      const inToolbarInput =
        activeEl &&
        ['INPUT', 'SELECT', 'TEXTAREA'].includes(activeEl.tagName) &&
        (activeEl.closest('[data-testid="contextual-toolbar"]') ||
          activeEl.closest('[data-testid="dockable-panel-host"]'));
      if (!inToolbarInput) {
        el.focus();
      }
      const sel = selectionRef?.current;
      if (document.activeElement === el) {
        if (sel && (sel.start !== undefined || sel.end !== undefined)) {
          restorePlainTextSelection(el, sel.start, sel.end);
        } else {
          const len = (layer.text || '').length;
          restorePlainTextSelection(el, len, len);
        }
      }
    } else if (document.activeElement === el && selectionRef?.current) {
      restorePlainTextSelection(el, selectionRef.current.start, selectionRef.current.end);
    }
  });

  const syncSelection = () => {
    const el = localRef.current;
    if (!el) return;
    const offsets = getPlainTextSelectionOffsets(el);
    if (selectionRef) selectionRef.current = offsets;
    onSelectionChange?.(offsets);
  };

  return (
    <div
      ref={(el) => {
        localRef.current = el;
        if (editorRef) editorRef.current = el;
      }}
      contentEditable
      suppressContentEditableWarning
      data-text-editor="true"
      data-rich-text-editor="true"
      data-testid="inline-text-editor"
      className={className}
      onInput={(e) => {
        const offsets = getPlainTextSelectionOffsets(e.currentTarget);
        const nextText = extractPlainTextFromEditable(e.currentTarget);
        if (selectionRef) selectionRef.current = offsets;
        onSelectionChange?.(offsets);
        onChangeText?.(nextText);
      }}
      onKeyUp={syncSelection}
      onMouseUp={syncSelection}
      onSelect={syncSelection}
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        syncSelection();
      }}
      onBlur={(e) => {
        if (Date.now() - mountedAtRef.current < 300) {
          localRef.current?.focus();
          return;
        }
        const rel = e.relatedTarget;
        if (
          rel &&
          (rel.closest('[data-testid="contextual-toolbar"]') ||
            rel.closest('[data-testid="properties-panel"]') ||
            rel.closest('[data-testid="dockable-panel-host"]') ||
            rel.closest('[data-panel-group="true"]') ||
            rel.closest('[data-panel-id]') ||
            rel.closest('[data-testid="font-settings-modal"]') ||
            rel.closest('[data-testid="text-styles-modal"]') ||
            rel.closest('[data-testid="warp-text-modal"]') ||
            rel.closest('[data-testid="transliteration-popup"]') ||
            rel.closest('[class*="contextualToolbar"]') ||
            rel.closest('[class*="propertiesPanel"]'))
        ) {
          return;
        }
        onFinishEdit?.();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          e.nativeEvent?.stopImmediatePropagation?.();
          onFinishEdit?.();
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          e.nativeEvent?.stopImmediatePropagation?.();
          onCancelEdit?.();
          return;
        }
        if (
          (e.ctrlKey || e.metaKey) &&
          !e.altKey &&
          !e.shiftKey &&
          (e.key === 'a' || e.key === 'A' || e.code === 'KeyA')
        ) {
          e.preventDefault();
          e.nativeEvent?.stopImmediatePropagation?.();
          const len = (layer.text || '').length;
          restorePlainTextSelection(e.currentTarget, 0, len);
          if (selectionRef) selectionRef.current = { start: 0, end: len };
          onSelectionChange?.({ start: 0, end: len });
        }
      }}
      style={{
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        boxSizing: 'border-box',
        outline: 'none',
        border: 'none',
        boxShadow: 'none',
        borderRadius: 0,
        padding: '2px',
        margin: 0,
        whiteSpace: layer.autoWidth ? 'pre' : 'pre-wrap',
        wordBreak: layer.autoWidth ? 'normal' : 'break-word',
        overflowWrap: layer.autoWidth ? 'normal' : 'break-word',
        backgroundColor:
          layer.bgColor && layer.bgColor !== 'transparent' ? layer.bgColor : 'transparent',
        caretColor: layer.styles?.colorOverlay?.enabled
          ? layer.styles.colorOverlay.color
          : layer.color || '#000000',
      }}
    />
  );
}

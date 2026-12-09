import { useId } from 'react';
import { generateSvgPath } from '../../utils/vectorPathUtils';

export function getTemplateThumbBackgroundStyle(template) {
  const bg = template?.background;
  if (!bg) return { background: '#0f172a' };
  if (bg.type === 'radial' && Array.isArray(bg.colors) && bg.colors.length >= 2) {
    return { background: `radial-gradient(circle at 50% 45%, ${bg.colors.join(', ')})` };
  }
  if (bg.type === 'linear' && Array.isArray(bg.colors) && bg.colors.length >= 2) {
    return { background: `linear-gradient(${bg.angle ?? 135}deg, ${bg.colors.join(', ')})` };
  }
  return { background: bg.color || '#0f172a' };
}

/**
 * Renders a lightweight miniature SVG preview directly from a template's
 * structured background & layer definitions (shapes, images, text).
 */
export function TemplatePreviewThumb({ template, className = '' }) {
  const uid = useId().replace(/:/g, '');
  if (!template) return null;

  const w = Math.max(1, Number(template.width) || 1000);
  const h = Math.max(1, Number(template.height) || 1000);
  const bg = template.background;
  const bgId = `tpl-bg-${uid}`;

  const renderShape = (layer) => {
    const lx = layer.x || 0;
    const ly = layer.y || 0;
    const lw = Math.max(1, layer.width || 100);
    const lh = Math.max(1, layer.height || 100);
    const hasGrad = Boolean(layer.styles?.gradientOverlay?.enabled);
    const fill = hasGrad
      ? `url(#tpl-grad-${uid}-${layer.id})`
      : layer.fillColor && layer.fillColor !== 'transparent'
        ? layer.fillColor
        : 'none';
    const stroke = layer.strokeColor && layer.strokeColor !== 'transparent' ? layer.strokeColor : 'none';
    const strokeWidth = stroke !== 'none' ? layer.strokeWidth || 0 : 0;
    const opacity = (layer.opacity ?? 100) / 100;
    const transform = layer.rotation
      ? `rotate(${layer.rotation} ${lx + lw / 2} ${ly + lh / 2})`
      : undefined;

    if (layer.shapeType === 'custom-path' && (layer.pathData || Array.isArray(layer.points))) {
      const d = layer.pathData || generateSvgPath(layer.points, layer.closed !== false);
      const sx = layer.pathWidth > 0 ? lw / layer.pathWidth : 1;
      const sy = layer.pathHeight > 0 ? lh / layer.pathHeight : 1;
      return (
        <path
          key={layer.id}
          d={d}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={opacity}
          transform={`translate(${lx}, ${ly}) scale(${sx}, ${sy})${layer.rotation ? ` rotate(${layer.rotation} ${lw / (2 * sx)} ${lh / (2 * sy)})` : ''}`}
        />
      );
    }

    if (layer.shapeType === 'triangle') {
      return (
        <polygon
          key={layer.id}
          points={`${lx + lw / 2},${ly} ${lx + lw},${ly + lh} ${lx},${ly + lh}`}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          opacity={opacity}
          transform={transform}
        />
      );
    }

    if (layer.shapeType === 'diamond') {
      return (
        <polygon
          key={layer.id}
          points={`${lx + lw / 2},${ly} ${lx + lw},${ly + lh / 2} ${lx + lw / 2},${ly + lh} ${lx},${ly + lh / 2}`}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          opacity={opacity}
          transform={transform}
        />
      );
    }

    if (layer.shapeType === 'polygon') {
      const cx = lx + lw / 2;
      const cy = ly + lh / 2;
      const r = Math.min(lw, lh) / 2;
      const sides = Math.max(3, Number(layer.sides) || 6);
      const pts = [];
      for (let i = 0; i < sides; i++) {
        const a = (i * 2 * Math.PI) / sides - Math.PI / 2;
        pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
      }
      return (
        <polygon
          key={layer.id}
          points={pts.join(' ')}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          opacity={opacity}
          transform={transform}
        />
      );
    }

    if (layer.shapeType === 'circle' || layer.shapeType === 'ellipse') {
      return (
        <ellipse
          key={layer.id}
          cx={lx + lw / 2}
          cy={ly + lh / 2}
          rx={lw / 2}
          ry={lh / 2}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          opacity={opacity}
          transform={transform}
        />
      );
    }

    if (layer.shapeType === 'star') {
      const cx = lx + lw / 2;
      const cy = ly + lh / 2;
      const outerR = Math.min(lw, lh) / 2;
      const innerR = outerR * 0.42;
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
      }
      return (
        <polygon
          key={layer.id}
          points={pts.join(' ')}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          opacity={opacity}
          transform={transform}
        />
      );
    }

    const rx = layer.shapeType === 'rounded-rect' ? layer.borderRadius || 12 : 0;
    return (
      <rect
        key={layer.id}
        x={lx}
        y={ly}
        width={lw}
        height={lh}
        rx={rx}
        ry={rx}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        opacity={opacity}
        transform={transform}
      />
    );
  };

  const renderText = (layer) => {
    const lx = layer.x || 0;
    const ly = layer.y || 0;
    const lw = Math.max(1, layer.width || 200);
    const lh = Math.max(1, layer.height || 60);
    const fontSize = layer.fontSize || 48;
    const lineHeight = layer.lineHeight || 1.15;
    const lines = String(layer.text || '').split('\n');
    const anchor = layer.align === 'center' ? 'middle' : layer.align === 'right' ? 'end' : 'start';
    const textX = layer.align === 'center' ? lx + lw / 2 : layer.align === 'right' ? lx + lw : lx;
    const startY = ly + fontSize * 0.85;
    const transform = layer.rotation
      ? `rotate(${layer.rotation} ${lx + lw / 2} ${ly + lh / 2})`
      : undefined;

    const rawFont = layer.fontFamily || 'Inter, sans-serif';
    const fontFamily = rawFont.includes(',')
      ? rawFont
      : /serif|playfair|georgia|garamond|cinzel|baskerville/i.test(rawFont)
        ? `'${rawFont}', Georgia, serif`
        : `'${rawFont}', Inter, sans-serif`;

    return (
      <text
        key={layer.id}
        x={textX}
        y={startY}
        fill={layer.color || '#ffffff'}
        fontFamily={fontFamily}
        fontSize={fontSize}
        fontWeight={layer.fontWeight || '700'}
        fontStyle={layer.fontStyle || 'normal'}
        letterSpacing={layer.letterSpacing || 0}
        textAnchor={anchor}
        opacity={(layer.opacity ?? 100) / 100}
        transform={transform}
      >
        {lines.map((line, i) => (
          <tspan key={i} x={textX} dy={i === 0 ? 0 : fontSize * lineHeight}>
            {line}
          </tspan>
        ))}
      </text>
    );
  };

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio={w === h ? 'xMidYMid meet' : 'xMidYMid slice'}
      className={className}
      aria-hidden="true"
    >
      <defs>
        {bg?.type === 'radial' && Array.isArray(bg.colors) && (
          <radialGradient id={bgId} cx="50%" cy="50%" r="70%">
            {bg.colors.map((c, i) => (
              <stop key={i} offset={`${(i / Math.max(1, bg.colors.length - 1)) * 100}%`} stopColor={c} />
            ))}
          </radialGradient>
        )}
        {bg?.type === 'linear' && Array.isArray(bg.colors) && (
          <linearGradient id={bgId} x1="0%" y1="0%" x2="100%" y2="100%">
            {bg.colors.map((c, i) => (
              <stop key={i} offset={`${(i / Math.max(1, bg.colors.length - 1)) * 100}%`} stopColor={c} />
            ))}
          </linearGradient>
        )}
        {(template.layers || []).map((l) => {
          if (!l?.styles?.gradientOverlay?.enabled) return null;
          const g = l.styles.gradientOverlay;
          const rad = ((g.angle ?? 90) * Math.PI) / 180;
          const x1 = Math.round(50 - Math.cos(rad) * 50);
          const y1 = Math.round(50 - Math.sin(rad) * 50);
          const x2 = Math.round(50 + Math.cos(rad) * 50);
          const y2 = Math.round(50 + Math.sin(rad) * 50);
          return (
            <linearGradient key={`g-${l.id}`} id={`tpl-grad-${uid}-${l.id}`} x1={`${x1}%`} y1={`${y1}%`} x2={`${x2}%`} y2={`${y2}%`}>
              <stop offset="0%" stopColor={g.color1 || '#873bfa'} />
              <stop offset="100%" stopColor={g.color2 || '#ec4899'} />
            </linearGradient>
          );
        })}
        {(template.layers || []).map((l, idx, arr) => {
          const isBase = arr.some((other, oi) => oi > idx && other?.clippingMask);
          if (!isBase || l?.type !== 'shape') return null;
          if (l.shapeType === 'custom-path' && (l.pathData || Array.isArray(l.points))) {
            const d = l.pathData || generateSvgPath(l.points, l.closed !== false);
            const lx = l.x || 0;
            const ly = l.y || 0;
            const lw = Math.max(1, l.width || 100);
            const lh = Math.max(1, l.height || 100);
            const sx = l.pathWidth > 0 ? lw / l.pathWidth : 1;
            const sy = l.pathHeight > 0 ? lh / l.pathHeight : 1;
            return (
              <clipPath key={`clip-${l.id}`} id={`tpl-clip-${uid}-${l.id}`}>
                <path d={d} transform={`translate(${lx}, ${ly}) scale(${sx}, ${sy})`} />
              </clipPath>
            );
          }
          return null;
        })}
      </defs>

      {(w !== h) && (
        <rect
          x={0}
          y={0}
          width={w}
          height={h}
          fill={bg?.colors?.length >= 2 ? `url(#${bgId})` : bg?.color || '#0f172a'}
        />
      )}

      {(template.layers || []).map((layer, index, arr) => {
        if (!layer || layer.type === 'group' || layer.isGroup) return null;
        const baseClip =
          layer.clippingMask && index > 0
            ? arr.slice(0, index).reverse().find((l) => !l.clippingMask)
            : null;
        const clipAttr = baseClip?.shapeType === 'custom-path' ? `url(#tpl-clip-${uid}-${baseClip.id})` : undefined;
        if (layer.type === 'image' && layer.dataUrl) {
          return (
            <image
              key={layer.id}
              href={layer.dataUrl}
              x={layer.x || 0}
              y={layer.y || 0}
              width={layer.width || 100}
              height={layer.height || 100}
              preserveAspectRatio="xMidYMid slice"
              opacity={(layer.opacity ?? 100) / 100}
              clipPath={clipAttr}
            />
          );
        }
        if (layer.type === 'shape') return renderShape(layer);
        if (layer.type === 'text') return renderText(layer);
        return null;
      })}
    </svg>
  );
}

export default TemplatePreviewThumb;

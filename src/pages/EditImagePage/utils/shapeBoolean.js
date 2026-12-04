import paper from 'paper/dist/paper-core.js';
import {
  buildPolygonGeometry,
  buildStarGeometry,
  buildArrowGeometry,
  getCustomShapePreset,
  scaleNormalizedSvgPath,
  generateNextLayerName,
} from './shapeGeometry.js';
import { getLayerCornerRadii, getRoundedRectPath } from './transformMatrix.js';
import { createUniqueLayerId } from './documentManager.js';

export const SHAPE_BOOLEAN_OPERATIONS = [
  { id: 'unite', label: 'Unite / Combine', shortcutHint: 'Combine all selected shapes into one' },
  { id: 'subtract', label: 'Subtract Front', shortcutHint: 'Subtract topmost selected shape from shapes underneath' },
  { id: 'intersect', label: 'Intersect', shortcutHint: 'Keep only areas shared by all selected shapes' },
  { id: 'exclude', label: 'Exclude Overlap', shortcutHint: 'Remove overlapping areas and keep non-overlapping regions' },
  { id: 'divide', label: 'Divide', shortcutHint: 'Split selected shapes at all intersections into separate regions' },
  { id: 'trim', label: 'Trim', shortcutHint: 'Remove hidden overlapping portions according to stacking order' },
];

export function isBooleanCompatibleShapeLayer(layer) {
  return Boolean(
    layer &&
      layer.type === 'shape' &&
      !layer.locked &&
      layer.shapeType !== 'line'
  );
}

function createHeadlessPaperScope() {
  const scope = new paper.PaperScope();
  scope.setup(new scope.Size(2000, 2000));
  return scope;
}

function pathItemFromSvgPath(scope, d) {
  if (!d || typeof d !== 'string' || !d.trim()) return null;
  try {
    const item = new scope.CompoundPath(d);
    if (item.children && item.children.length === 1) {
      const single = item.children[0].clone({ insert: false });
      item.remove();
      return single;
    }
    return item;
  } catch {
    try {
      return new scope.Path(d);
    } catch {
      return null;
    }
  }
}

function buildLocalPathItem(scope, layer) {
  const w = Math.max(1, Number(layer.width) || 1);
  const h = Math.max(1, Number(layer.height) || 1);
  const st = layer.shapeType || 'rect';

  if (st === 'rect') {
    return new scope.Path.Rectangle(new scope.Rectangle(0, 0, w, h));
  }

  if (st === 'rounded-rect') {
    const radii = getLayerCornerRadii(layer);
    const hasCustom = radii.tl !== radii.tr || radii.tl !== radii.br || radii.tl !== radii.bl;
    if (hasCustom) {
      return pathItemFromSvgPath(scope, getRoundedRectPath(w, h, radii));
    }
    const r = Math.min(radii.tl || 0, w / 2, h / 2);
    return new scope.Path.Rectangle(new scope.Rectangle(0, 0, w, h), new scope.Size(r, r));
  }

  if (st === 'circle' || st === 'ellipse') {
    return new scope.Path.Ellipse(new scope.Rectangle(0, 0, w, h));
  }

  if (st === 'triangle') {
    return pathItemFromSvgPath(scope, `M ${w / 2} 0 L ${w} ${h} L 0 ${h} Z`);
  }

  if (st === 'diamond') {
    return pathItemFromSvgPath(scope, `M ${w / 2} 0 L ${w} ${h / 2} L ${w / 2} ${h} L 0 ${h / 2} Z`);
  }

  if (st === 'polygon') {
    const { pathData } = buildPolygonGeometry(
      w,
      h,
      layer.sides ?? layer.polygonSides ?? 6,
      layer.cornerRadius ?? 0,
      0,
      0
    );
    return pathItemFromSvgPath(scope, pathData);
  }

  if (st === 'star') {
    const { pathData } = buildStarGeometry(
      w,
      h,
      layer.starPoints ?? layer.pointsCount ?? 5,
      layer.innerRadiusRatio ?? 0.45,
      layer.cornerRadius ?? 0,
      0,
      0
    );
    return pathItemFromSvgPath(scope, pathData);
  }

  if (st === 'arrow') {
    const geom = buildArrowGeometry(layer, w, h, 0, 0);
    if (geom?.pathData) {
      return pathItemFromSvgPath(scope, geom.pathData);
    }
  }

  if (st === 'speech-bubble') {
    const r = Math.min(12, w * 0.12, h * 0.12);
    const bodyH = h * 0.8;
    const d = `M ${r} 0 H ${w - r} A ${r} ${r} 0 0 1 ${w} ${r} V ${bodyH - r} A ${r} ${r} 0 0 1 ${w - r} ${bodyH} H ${w * 0.4} L ${w * 0.2} ${h} V ${bodyH} H ${r} A ${r} ${r} 0 0 1 0 ${bodyH - r} V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`;
    return pathItemFromSvgPath(scope, d);
  }

  if (st === 'custom-shape') {
    const template =
      layer.customPathTemplate || getCustomShapePreset(layer.customShapeId)?.pathTemplate;
    if (template) {
      return pathItemFromSvgPath(scope, scaleNormalizedSvgPath(template, w, h, 0, 0));
    }
  }

  if (st === 'custom-path') {
    const rawD =
      layer.pathData ||
      (Array.isArray(layer.points) && layer.points.length >= 3
        ? `M ${layer.points.map((pt) => `${pt.x} ${pt.y}`).join(' L ')} Z`
        : null);
    if (rawD) {
      const item = pathItemFromSvgPath(scope, rawD);
      if (item && layer.pathWidth > 0 && layer.pathHeight > 0) {
        const sx = w / layer.pathWidth;
        const sy = h / layer.pathHeight;
        if (Math.abs(sx - 1) > 1e-4 || Math.abs(sy - 1) > 1e-4) {
          item.scale(sx, sy, new scope.Point(0, 0));
        }
      }
      return item;
    }
  }

  if (st === 'svg-asset' && Array.isArray(layer.svgElements)) {
    const vb = (layer.svgViewBox || '0 0 24 24').trim().split(/[\s,]+/).map(Number);
    const vbX = vb[0] || 0;
    const vbY = vb[1] || 0;
    const vbW = vb[2] > 0 ? vb[2] : 24;
    const vbH = vb[3] > 0 ? vb[3] : 24;
    const sx = w / vbW;
    const sy = h / vbH;
    let combined = null;
    for (const el of layer.svgElements) {
      let sub = null;
      const a = el.attrs || {};
      if (el.tag === 'path' && a.d) {
        sub = pathItemFromSvgPath(scope, a.d);
      } else if (el.tag === 'rect') {
        sub = new scope.Path.Rectangle(
          new scope.Rectangle(
            parseFloat(a.x || 0),
            parseFloat(a.y || 0),
            parseFloat(a.width || 0),
            parseFloat(a.height || 0)
          )
        );
      } else if (el.tag === 'circle') {
        const r = parseFloat(a.r || 0);
        const cx = parseFloat(a.cx || 0);
        const cy = parseFloat(a.cy || 0);
        sub = new scope.Path.Circle(new scope.Point(cx, cy), r);
      } else if (el.tag === 'ellipse') {
        const rx = parseFloat(a.rx || 0);
        const ry = parseFloat(a.ry || 0);
        const cx = parseFloat(a.cx || 0);
        const cy = parseFloat(a.cy || 0);
        sub = new scope.Path.Ellipse(new scope.Rectangle(cx - rx, cy - ry, rx * 2, ry * 2));
      } else if (el.tag === 'polygon' && a.points) {
        const nums = a.points.trim().split(/[\s,]+/).map(Number);
        if (nums.length >= 6) {
          let d = `M ${nums[0]} ${nums[1]}`;
          for (let i = 2; i < nums.length; i += 2) {
            d += ` L ${nums[i]} ${nums[i + 1]}`;
          }
          d += ' Z';
          sub = pathItemFromSvgPath(scope, d);
        }
      }
      if (!sub) continue;
      if (vbX !== 0 || vbY !== 0) sub.translate(new scope.Point(-vbX, -vbY));
      sub.scale(sx, sy, new scope.Point(0, 0));
      if (!combined) {
        combined = sub;
      } else {
        const next = combined.unite(sub);
        combined.remove();
        sub.remove();
        combined = next;
      }
    }
    return combined;
  }

  return new scope.Path.Rectangle(new scope.Rectangle(0, 0, w, h));
}

function layerToPaperItem(scope, layer) {
  const item = buildLocalPathItem(scope, layer);
  if (!item) return null;
  const w = Math.max(1, Number(layer.width) || 1);
  const h = Math.max(1, Number(layer.height) || 1);
  if (layer.rotation && Math.abs(layer.rotation) > 1e-4) {
    item.rotate(layer.rotation, new scope.Point(w / 2, h / 2));
  }
  item.translate(new scope.Point(layer.x || 0, layer.y || 0));
  return item;
}

function splitDisconnectedRegions(scope, item) {
  if (!item) return [];
  if (!item.children || item.children.length <= 1) {
    return item.area !== 0 && item.bounds.width >= 0.5 && item.bounds.height >= 0.5 ? [item] : [];
  }
  const paths = item.children.filter((c) => c.bounds.width >= 0.5 && c.bounds.height >= 0.5);
  if (paths.length <= 1) return paths.length === 1 ? [item] : [];

  // Group holes with their containing outer contour
  const sorted = [...paths].sort((a, b) => Math.abs(b.area) - Math.abs(a.area));
  const groups = [];
  const assigned = new Set();

  for (let i = 0; i < sorted.length; i++) {
    if (assigned.has(i)) continue;
    const outer = sorted[i];
    assigned.add(i);
    const groupPaths = [outer.clone({ insert: false })];
    for (let j = i + 1; j < sorted.length; j++) {
      if (assigned.has(j)) continue;
      const inner = sorted[j];
      try {
        if (outer.contains(inner.interiorPoint)) {
          groupPaths.push(inner.clone({ insert: false }));
          assigned.add(j);
        }
      } catch {
        // ignore point-in-path edge error
      }
    }
    if (groupPaths.length === 1) {
      groups.push(groupPaths[0]);
    } else {
      const cp = new scope.CompoundPath({ children: groupPaths, insert: false });
      groups.push(cp);
    }
  }
  return groups;
}

function paperItemToShapeLayer(scope, item, templateLayer, name, existingLayersForId) {
  if (!item) return null;
  const bounds = item.bounds;
  if (!bounds || bounds.width < 0.5 || bounds.height < 0.5) return null;

  const localItem = item.clone({ insert: false });
  localItem.translate(new scope.Point(-bounds.x, -bounds.y));
  const pathData = localItem.pathData;
  localItem.remove();

  if (!pathData || !pathData.trim()) return null;

  const w = Math.max(1, Math.round(bounds.width * 100) / 100);
  const h = Math.max(1, Math.round(bounds.height * 100) / 100);
  const x = Math.round(bounds.x * 100) / 100;
  const y = Math.round(bounds.y * 100) / 100;

  return {
    id: createUniqueLayerId('shape', existingLayersForId),
    name,
    type: 'shape',
    shapeType: 'custom-path',
    x,
    y,
    width: w,
    height: h,
    pathData,
    pathWidth: w,
    pathHeight: h,
    fillRule: 'evenodd',
    rotation: 0,
    fillColor: templateLayer.fillColor ?? '#000000',
    strokeColor: templateLayer.strokeColor ?? 'transparent',
    strokeWidth: templateLayer.strokeWidth ?? 0,
    opacity: templateLayer.opacity ?? 100,
    blendMode: templateLayer.blendMode || 'normal',
    styles: templateLayer.styles ? JSON.parse(JSON.stringify(templateLayer.styles)) : undefined,
    visible: true,
    locked: false,
    hidden: false,
    parentId: templateLayer.parentId || null,
  };
}

/**
 * Executes a genuine vector Boolean / Pathfinder operation on `selectedLayers`
 * (provided in natural bottom-to-top stacking order).
 * Returns `{ resultLayers: Layer[], historyLabel: string }` or `null` if empty.
 */
export function executeShapeBooleanOperation(opId, selectedLayers, allLayers = []) {
  if (!Array.isArray(selectedLayers) || selectedLayers.length < 2) return null;
  const compatible = selectedLayers.filter(isBooleanCompatibleShapeLayer);
  if (compatible.length < 2) return null;

  const scope = createHeadlessPaperScope();
  try {
    const entries = compatible
      .map((layer) => ({ layer, item: layerToPaperItem(scope, layer) }))
      .filter((e) => Boolean(e.item));

    if (entries.length < 2) return null;

    const topLayer = entries[entries.length - 1].layer;
    const baseLayer = entries[0].layer;
    const allocatedIdsTracker = [...allLayers];
    const resultLayers = [];

    const pushResult = (item, styleLayer, baseName) => {
      const name = generateNextLayerName(baseName, allocatedIdsTracker);
      const layerObj = paperItemToShapeLayer(scope, item, styleLayer, name, allocatedIdsTracker);
      if (layerObj) {
        allocatedIdsTracker.push(layerObj);
        resultLayers.push(layerObj);
      }
    };

    if (opId === 'unite') {
      let acc = entries[0].item.clone();
      for (let i = 1; i < entries.length; i++) {
        const next = acc.unite(entries[i].item);
        acc.remove();
        acc = next;
      }
      pushResult(acc, topLayer, 'Combined Shape');
      acc.remove();
    } else if (opId === 'subtract') {
      const front = entries[entries.length - 1].item;
      for (let i = 0; i < entries.length - 1; i++) {
        const sub = entries[i].item.subtract(front);
        pushResult(sub, entries[i].layer, 'Subtracted Shape');
        sub.remove();
      }
    } else if (opId === 'intersect') {
      let acc = entries[0].item.clone();
      for (let i = 1; i < entries.length; i++) {
        const next = acc.intersect(entries[i].item);
        acc.remove();
        acc = next;
      }
      pushResult(acc, topLayer, 'Intersected Shape');
      acc.remove();
    } else if (opId === 'exclude') {
      let acc = entries[0].item.clone();
      for (let i = 1; i < entries.length; i++) {
        const next = acc.exclude(entries[i].item);
        acc.remove();
        acc = next;
      }
      pushResult(acc, baseLayer, 'Excluded Shape');
      acc.remove();
    } else if (opId === 'divide') {
      let regions = splitDisconnectedRegions(scope, entries[0].item).map((item) => ({
        item,
        layer: entries[0].layer,
      }));

      for (let k = 1; k < entries.length; k++) {
        const curItem = entries[k].item;
        const curLayer = entries[k].layer;
        const nextRegions = [];
        let remainder = curItem.clone();

        for (const reg of regions) {
          const outside = reg.item.subtract(curItem);
          const inside = reg.item.intersect(curItem);

          for (const piece of splitDisconnectedRegions(scope, outside)) {
            nextRegions.push({ item: piece, layer: reg.layer });
          }
          for (const piece of splitDisconnectedRegions(scope, inside)) {
            nextRegions.push({ item: piece, layer: curLayer });
          }
          const nextRem = remainder.subtract(reg.item);
          remainder.remove();
          remainder = nextRem;
          outside.remove();
          inside.remove();
          reg.item.remove();
        }

        for (const piece of splitDisconnectedRegions(scope, remainder)) {
          nextRegions.push({ item: piece, layer: curLayer });
        }
        remainder.remove();
        regions = nextRegions;
      }

      for (const reg of regions) {
        pushResult(reg.item, reg.layer, 'Divided Shape');
        reg.item.remove();
      }
    } else if (opId === 'trim') {
      for (let i = 0; i < entries.length; i++) {
        if (i === entries.length - 1) {
          pushResult(entries[i].item, entries[i].layer, 'Trimmed Shape');
          continue;
        }
        let accAbove = entries[i + 1].item.clone();
        for (let j = i + 2; j < entries.length; j++) {
          const next = accAbove.unite(entries[j].item);
          accAbove.remove();
          accAbove = next;
        }
        const trimmed = entries[i].item.subtract(accAbove);
        accAbove.remove();
        pushResult(trimmed, entries[i].layer, 'Trimmed Shape');
        trimmed.remove();
      }
    }

    const opMeta = SHAPE_BOOLEAN_OPERATIONS.find((o) => o.id === opId);
    return {
      resultLayers,
      historyLabel: opMeta ? opMeta.label : 'Shape Boolean',
    };
  } finally {
    scope.project?.clear();
    scope.remove();
  }
}

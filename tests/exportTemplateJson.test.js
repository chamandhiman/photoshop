import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import {
  PROJECT_FORMAT,
  PROJECT_SCHEMA_VERSION,
  buildTemplateJsonFilename,
  serializeProject,
  deserializeProject,
} from '../src/pages/EditImagePage/utils/projectSerializer.js';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      specifier === 'firebase-admin/firestore' ||
      specifier === '../firebaseAdmin.js' ||
      specifier === '../authMiddleware.js'
    ) {
      return { url: `mock://${specifier}`, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.startsWith('mock://')) {
      return {
        format: 'module',
        source: `
          export const FieldValue = {};
          export const Timestamp = {};
          export const getAdminDb = () => null;
          export const requireAuth = (_req, _res, next) => next();
          export const requireAdmin = (_req, _res, next) => next();
        `,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const { validateNativeProjectPayload } = await import('../server/routes/adminRoutes.js');

test('buildTemplateJsonFilename produces sanitized -template.json filenames', () => {
  assert.equal(buildTemplateJsonFilename('Summer Promo.psd'), 'Summer Promo-template.json');
  assert.equal(buildTemplateJsonFilename('Brand:Kit/v2.png'), 'Brand-Kit-v2-template.json');
  assert.equal(buildTemplateJsonFilename(''), 'Untitled-1-template.json');
});

test('Full round-trip: serializeProject -> Admin upload validation -> Draft/Publish -> User copy -> deserializeProject', () => {
  const docModel = {
    id: 'doc-export-1',
    name: 'Hero Poster.psd',
    width: 1200,
    height: 1500,
    origWidth: 1200,
    origHeight: 1500,
    resolution: 72,
    canvasBgOption: 'custom',
    canvasCustomColor: '#0f172a',
    isTransparent: false,
    selectedLayerId: 'txt-headline',
    selectedLayerIds: ['txt-headline'],
    guides: [{ id: 'g1', orientation: 'vertical', position: 600 }],
    layers: [
      {
        id: 'background',
        name: 'Background',
        type: 'image',
        isBackground: true,
        dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
        x: 0,
        y: 0,
        width: 1200,
        height: 1500,
        opacity: 100,
        hidden: false,
      },
      {
        id: 'grp-hero',
        name: 'Hero Group',
        type: 'group',
        isGroup: true,
        expanded: true,
        opacity: 90,
        hidden: false,
      },
      {
        id: 'shp-card',
        name: 'Card Shape',
        type: 'shape',
        shapeType: 'rounded-rect',
        parentId: 'grp-hero',
        x: 100,
        y: 200,
        width: 1000,
        height: 600,
        borderRadius: 24,
        fillColor: '#7c3aed',
        strokeColor: '#ffffff',
        strokeWidth: 4,
        rotation: 5,
        opacity: 95,
        hidden: false,
      },
      {
        id: 'img-product',
        name: 'Product Photo',
        type: 'image',
        parentId: 'grp-hero',
        dataUrl: 'data:image/png;base64,AAAA',
        mask: { enabled: true, dataUrl: 'data:image/png;base64,BBBB' },
        x: 200,
        y: 250,
        width: 400,
        height: 400,
        opacity: 100,
        hidden: false,
      },
      {
        id: 'txt-headline',
        name: 'Headline',
        type: 'text',
        parentId: 'grp-hero',
        text: 'SUMMER SALE',
        fontFamily: 'Montserrat',
        fontSize: 84,
        fontWeight: '800',
        color: '#ffffff',
        align: 'center',
        x: 250,
        y: 680,
        width: 700,
        height: 110,
        rotation: -2,
        opacity: 100,
        hidden: false,
      },
    ],
  };

  // 1. Export as Template JSON via native projectSerializer
  const exported = serializeProject(docModel);
  const jsonText = JSON.stringify(exported, null, 2);
  const parsed = JSON.parse(jsonText);

  assert.equal(parsed.format, PROJECT_FORMAT);
  assert.equal(parsed.schemaVersion, PROJECT_SCHEMA_VERSION);
  assert.equal(parsed.width, 1200);
  assert.equal(parsed.height, 1500);
  assert.equal(parsed.layers.length, 5);

  // 2. Admin frontend & backend upload validation
  assert.equal(parsed.format === 'pstudio-json' && Array.isArray(parsed.layers) && parsed.layers.length > 0, true);
  const serverValidation = validateNativeProjectPayload(parsed);
  assert.deepEqual(serverValidation, { valid: true });

  // 3. Simulate Admin Draft -> Publish -> User Dashboard independent copy -> Open in Editor
  const publishedTemplateRecord = {
    id: 'tpl-hero-1',
    status: 'published',
    projectData: parsed,
  };
  const independentUserCopy = JSON.parse(JSON.stringify(publishedTemplateRecord.projectData));
  const reopenedDoc = deserializeProject(independentUserCopy);

  assert.equal(reopenedDoc.width, 1200);
  assert.equal(reopenedDoc.height, 1500);
  assert.deepEqual(
    reopenedDoc.layers.map((l) => l.id),
    ['background', 'grp-hero', 'shp-card', 'img-product', 'txt-headline']
  );

  const reopenedGroup = reopenedDoc.layers.find((l) => l.id === 'grp-hero');
  const reopenedShape = reopenedDoc.layers.find((l) => l.id === 'shp-card');
  const reopenedImage = reopenedDoc.layers.find((l) => l.id === 'img-product');
  const reopenedText = reopenedDoc.layers.find((l) => l.id === 'txt-headline');

  assert.equal(reopenedGroup.type, 'group');
  assert.equal(reopenedShape.parentId, 'grp-hero');
  assert.equal(reopenedShape.borderRadius, 24);
  assert.equal(reopenedShape.rotation, 5);
  assert.equal(reopenedImage.mask.enabled, true);
  assert.equal(reopenedImage.mask.dataUrl, 'data:image/png;base64,BBBB');
  assert.equal(reopenedText.text, 'SUMMER SALE');
  assert.equal(reopenedText.fontFamily, 'Montserrat');
  assert.equal(reopenedText.fontSize, 84);

  // Editing user copy does not mutate published template
  reopenedText.text = 'USER EDITED';
  assert.equal(publishedTemplateRecord.projectData.layers[4].text, 'SUMMER SALE');
});

test('ApplicationMenuBar, MobileEditorMenus, and EditImagePage wire Export as Template JSON', () => {
  const menuSrc = fs.readFileSync(
    new URL('../src/pages/EditImagePage/components/ApplicationMenuBar.jsx', import.meta.url),
    'utf8'
  );
  const mobileSrc = fs.readFileSync(
    new URL('../src/pages/EditImagePage/components/MobileEditorMenus.jsx', import.meta.url),
    'utf8'
  );
  const editSrc = fs.readFileSync(
    new URL('../src/pages/EditImagePage/EditImagePage.jsx', import.meta.url),
    'utf8'
  );

  assert.ok(menuSrc.includes('data-testid="menu-file-export-template-json"'));
  assert.ok(menuSrc.includes('Export as Template JSON'));
  assert.ok(mobileSrc.includes('Export as Template JSON'));
  assert.ok(editSrc.includes('handleExportTemplateJson'));
  assert.ok(editSrc.includes('buildTemplateJsonFilename'));
});

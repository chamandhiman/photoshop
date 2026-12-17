import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const adminDir = path.resolve(__dirname, '../src/pages/Admin');

const read = (file) => fs.readFileSync(path.join(adminDir, file), 'utf8').replace(/\r\n/g, '\n');

const layoutJsx = read('AdminLayout.jsx');
const layoutCss = read('AdminLayout.module.css');
const consoleCss = read('AdminConsole.module.css');
const analyticsCss = read('AdminAnalyticsPage.module.css');
const overviewJsx = read('AdminOverviewPage.jsx');
const templatesJsx = read('AdminTemplatesPage.jsx');
const categoriesJsx = read('AdminCategoriesPage.jsx');

test('AdminLayout provides fixed mobile bottom nav (Overview | Templates | Categories | Analytics | More) and More bottom sheet', () => {
  assert.ok(layoutJsx.includes('data-testid="admin-mobile-bottom-nav"'));
  assert.ok(layoutJsx.includes('data-testid="admin-mobile-more-btn"'));
  assert.ok(layoutJsx.includes('data-testid="admin-more-sheet"'));
  assert.ok(layoutJsx.includes('data-testid="admin-more-return-editor"'));
  assert.ok(layoutJsx.includes('data-testid="admin-more-signout"'));
  assert.ok(layoutJsx.includes('data-testid="admin-tablet-sidebar-toggle"'));

  assert.ok(layoutCss.includes('@media (min-width: 768px) and (max-width: 1023px)'));
  assert.ok(layoutCss.includes('@media (max-width: 767px)'));
  assert.ok(layoutCss.includes('env(safe-area-inset-bottom, 0px)'));
  assert.ok(layoutCss.includes('100dvh'));
});

test('AdminConsole CSS supports tablet 2-col grids, mobile 2-col KPIs, 1-col templates/forms, and 359px narrow fallback', () => {
  assert.ok(consoleCss.includes('@media (max-width: 1023px)'));
  assert.ok(consoleCss.includes('@media (max-width: 767px)'));
  assert.ok(consoleCss.includes('@media (max-width: 359px)'));
  assert.ok(consoleCss.includes('env(safe-area-inset-bottom, 0px)'));
});

test('AdminOverview, AdminTemplates, AdminCategories, and AdminAnalytics include mobile-friendly lists, filters, and bottom-sheet modals', () => {
  assert.ok(overviewJsx.includes('data-testid="mobile-recent-registrations"'));
  assert.ok(templatesJsx.includes('data-testid="admin-templates-filter-toggle"'));
  assert.ok(categoriesJsx.includes('data-testid="mobile-categories-list"'));
  assert.ok(analyticsCss.includes('@media (max-width: 767px)'));
  assert.ok(analyticsCss.includes('grid-template-columns: repeat(2, minmax(0, 1fr))'));
});

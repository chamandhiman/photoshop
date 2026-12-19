import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('Background Removal engine and local imgly model assets are present and Cloudflare-safe', () => {
  const enginePath = path.join(rootDir, 'src/tools/backgroundRemoval/backgroundRemoval.js');
  assert.ok(fs.existsSync(enginePath), 'Missing backgroundRemoval.js');

  const engineCode = fs.readFileSync(enginePath, 'utf8');
  assert.ok(engineCode.includes("@imgly/background-removal"), 'Missing @imgly/background-removal import');
  assert.ok(engineCode.includes("model: 'isnet_quint8'"), 'Missing isnet_quint8 model config');
  assert.ok(engineCode.includes('/imgly/'), 'Missing local /imgly/ publicPath');

  const imglyDir = path.join(rootDir, 'public/imgly');
  assert.ok(fs.existsSync(path.join(imglyDir, 'resources.json')), 'Missing public/imgly/resources.json');
  const files = fs.readdirSync(imglyDir);
  assert.ok(files.length >= 16, `Expected at least 16 imgly assets, found ${files.length}`);

  const MAX_CF_BYTES = 25 * 1024 * 1024;
  for (const file of files) {
    const stat = fs.statSync(path.join(imglyDir, file));
    assert.ok(stat.size <= MAX_CF_BYTES, `Asset ${file} exceeds 25 MiB Cloudflare limit (${stat.size})`);
  }
});

test('Photoshop Studio wires Remove Background into Desktop Menu, Mobile More Grid, Layer Stack, and History', () => {
  const editPage = fs.readFileSync(path.join(rootDir, 'src/pages/EditImagePage/EditImagePage.jsx'), 'utf8');
  const menuBar = fs.readFileSync(path.join(rootDir, 'src/pages/EditImagePage/components/ApplicationMenuBar.jsx'), 'utf8');
  const mobilePanel = fs.readFileSync(path.join(rootDir, 'src/pages/EditImagePage/components/MobileEditorPanel.jsx'), 'utf8');

  assert.ok(editPage.includes('removeImageBackground'), 'EditImagePage must import removeImageBackground');
  assert.ok(editPage.includes('handleRemoveBackground'), 'EditImagePage must define handleRemoveBackground');
  assert.ok(editPage.includes('isRemovingBgRef.current'), 'EditImagePage must guard against simultaneous runs');
  assert.ok(editPage.includes("pushHistory(null, nextLayers, 'Remove Background')"), 'Must push Undo/Redo history entry');
  assert.ok(editPage.includes('data-testid="bg-removal-progress"'), 'Must render progress indicator');

  assert.ok(menuBar.includes('data-testid="menu-image-remove-bg"'), 'Desktop Image menu must include Remove Background');
  assert.ok(mobilePanel.includes("id: 'remove-bg'"), 'Mobile More Tools grid must include Remove BG');
});

test('Dedicated AI Tools menu exists on Desktop and Mobile with correct tool statuses', () => {
  const catalogPath = path.join(rootDir, 'src/pages/EditImagePage/utils/aiToolsCatalog.js');
  assert.ok(fs.existsSync(catalogPath), 'Missing aiToolsCatalog.js');
  const catalog = fs.readFileSync(catalogPath, 'utf8');
  assert.ok(catalog.includes("id: 'remove-background'") && catalog.includes("status: 'Available'"));
  assert.ok(catalog.includes("id: 'object-removal'") && catalog.includes("status: 'Available'"));
  assert.ok(catalog.includes("id: 'image-extender'") && catalog.includes("status: 'Coming Soon'"));
  assert.ok(catalog.includes("id: 'generative-fill'") && catalog.includes("status: 'API Required'"));

  const menuBar = fs.readFileSync(path.join(rootDir, 'src/pages/EditImagePage/components/ApplicationMenuBar.jsx'), 'utf8');
  assert.ok(menuBar.includes('data-testid="menu-btn-ai-tools"'), 'Desktop AI Tools menu button missing');
  assert.ok(menuBar.includes('data-testid="dropdown-menu-ai-tools"'), 'Desktop AI Tools dropdown missing');
  assert.ok(menuBar.includes('data-testid={`menu-ai-tool-${tool.id}`}'), 'Desktop AI tool items missing');

  const mobilePanel = fs.readFileSync(path.join(rootDir, 'src/pages/EditImagePage/components/MobileEditorPanel.jsx'), 'utf8');
  assert.ok(mobilePanel.includes("id: 'ai-tools'"), 'Mobile More grid must include AI Tools entry');
  assert.ok(mobilePanel.includes('data-testid="mobile-ai-tools-panel"'), 'Mobile AI Tools panel missing');
  assert.ok(mobilePanel.includes('data-testid={`mobile-ai-tool-${tool.id}`}'), 'Mobile AI tool items missing');
});

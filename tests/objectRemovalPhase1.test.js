import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('Phase 1 Object Removal core files, 1.21.0 ONNX WASM assets, and local LaMa model exist', () => {
  const requiredFiles = [
    'src/tools/objectRemover/lamaInpainting.js',
    'src/tools/objectRemover/lamaInpainting.worker.js',
    'src/config/models.js',
    'src/utils/modelDownloader.js',
    'public/onnx/ort-wasm-simd-threaded.mjs',
    'public/onnx/ort-wasm-simd-threaded.wasm',
    'models/lama_fp32.onnx',
  ];

  for (const rel of requiredFiles) {
    assert.ok(fs.existsSync(path.join(rootDir, rel)), `Missing required Phase 1 file: ${rel}`);
  }

  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies['onnxruntime-web'], '1.21.0');
  assert.ok(pkg.dependencies['@imgly/background-removal']);

  const wasmStat = fs.statSync(path.join(rootDir, 'public/onnx/ort-wasm-simd-threaded.wasm'));
  const mjsStat = fs.statSync(path.join(rootDir, 'public/onnx/ort-wasm-simd-threaded.mjs'));
  assert.equal(wasmStat.size, 12666427, 'Expected onnxruntime-web@1.21.0 WASM size');
  assert.equal(mjsStat.size, 26583, 'Expected onnxruntime-web@1.21.0 MJS size');

  const lamaStat = fs.statSync(path.join(rootDir, 'models/lama_fp32.onnx'));
  assert.equal(lamaStat.size, 208044816, 'Expected lama_fp32.onnx size (208044816 bytes)');
});

test('Phase 1 keeps Object Removal unwired/lazy and preserves Background Removal', () => {
  const modelsCode = fs.readFileSync(path.join(rootDir, 'src/config/models.js'), 'utf8');
  assert.ok(modelsCode.includes('https://huggingface.co/Carve/LaMa-ONNX/resolve/main/lama_fp32.onnx'));
  assert.ok(modelsCode.includes('/models/lama_fp32.onnx'));

  const catalogCode = fs.readFileSync(path.join(rootDir, 'src/pages/EditImagePage/utils/aiToolsCatalog.js'), 'utf8');
  assert.ok(catalogCode.includes("id: 'object-removal'"));
  assert.ok(catalogCode.includes("status: 'Available'"));

  const editPageCode = fs.readFileSync(path.join(rootDir, 'src/pages/EditImagePage/EditImagePage.jsx'), 'utf8');
  assert.ok(!editPageCode.includes("from '@/tools/objectRemover/lamaInpainting'"), 'LaMa must be dynamically imported, not statically loaded at editor startup');
});

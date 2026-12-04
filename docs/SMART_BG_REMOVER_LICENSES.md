# Smart Background Remover — Model, Architecture & Licensing Notes

## Model & Runtime Overview

Photoshop Studio's **Smart Background Remover** runs 100% client-side in the browser with no external API keys, paid cloud endpoints, or uploads required.

| Component | Package / Source | License | Size | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| ONNX Runtime Web (WASM) | `onnxruntime-web` (`^1.31.1`) | MIT | `14.16 MiB` (`ort-wasm-simd-threaded.wasm`) + `24 KB` (`ort-wasm-simd-threaded.mjs`) | Executes neural inference in-browser via WebAssembly SIMD |
| U²-NetP Weights | `u2netp.onnx` (`huggingface.co/edgetools/u2netp`) | Apache-2.0 | `4.36 MiB` (`4,574,861` bytes) | Salient foreground object segmentation (`320 × 320` ImageNet-normalized NCHW float32 input -> `d0` `[1, 1, 320, 320]` probability mask) |
| Guided Filter Refiner | `src/pages/EditImagePage/utils/smartBgRemover.js` | Project License | — | Full-resolution `O(N)` grayscale guided filter & smoothstep alpha matting to align edges sharply to original pixels |

## Caching, Asset Sizing & Deployment

1. **Cloudflare Pages / Workers Static Asset Limit (`<= 25 MiB`)**:
   - All runtime files placed in `public/models/` and `public/onnx/` are well below Cloudflare's `25 MiB` per-asset ceiling (`u2netp.onnx`: `4.36 MiB`, `ort-wasm-simd-threaded.wasm`: `14.16 MiB`).
   - Larger optional ORT bundles (`.jsep.wasm` / `.asyncify.wasm`, >28 MiB) are intentionally excluded by importing `onnxruntime-web/wasm` and pointing `ort.env.wasm.wasmPaths` to `/onnx/`.
2. **Browser CacheStorage Caching**:
   - On first run, `u2netp.onnx` is fetched from `/models/u2netp.onnx` and persisted inside browser `CacheStorage` (`photoshop-studio-ai-models-v1`) so subsequent runs initialize offline from cache immediately.
   - Multi-threading automatically adapts (`self.crossOriginIsolated ? min(4, hardwareConcurrency) : 1`) so both COOP/COEP-enabled headers and standard static hosting work reliably.
3. **Non-Destructive Mask Workflow**:
   - Smart Background Remover creates an editable RGBA Layer Mask (`layer.mask = { enabled: true, dataUrl }`, `(255, 255, 255, alpha)`) without altering the original image layer pixels.
   - Users can refine with Brush/Eraser on the mask, invert the mask, temporarily disable/restore original, apply permanently, export transparent PNG, or round-trip via `.psd` export/import.

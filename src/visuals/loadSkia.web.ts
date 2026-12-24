// Metro serves this file straight from the package, so it always matches the installed version
// and the 8 MB file never goes in the repo.
import canvasKitWasm from 'canvaskit-wasm/bin/full/canvaskit.wasm';

/** On web, Skia is a WebAssembly file that must load before any code that uses Skia. */
export async function loadSkia(): Promise<void> {
  if (!document.createElement('canvas').getContext('webgl2')) {
    throw new Error('This browser has no WebGL 2, which these visuals draw with.');
  }
  const { LoadSkiaWeb } = await import('@shopify/react-native-skia/lib/module/web');
  await LoadSkiaWeb({ locateFile: () => canvasKitWasm });
}

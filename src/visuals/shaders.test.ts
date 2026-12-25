import CanvasKitInit from 'canvaskit-wasm/bin/full/canvaskit';

import { anvilShader } from './anvil/shader';
import { backdropShader } from './backdrop/shader';
import { muscleShader } from './body/muscleShader';

// Compiles the shaders with the same Skia that draws them on web. A typing mistake in a shader
// would otherwise only show up as an error on screen.
describe('shaders', () => {
  it.each([
    ['anvil', anvilShader],
    ['workout background', backdropShader],
    ['muscles by heat', (lite: boolean) => muscleShader(lite, 'heat')],
    ['muscles by level', (lite: boolean) => muscleShader(lite, 'levels')],
  ] as const)('%s compiles, in full and in lite', async (_name, source) => {
    const kit = await CanvasKitInit();
    for (const lite of [false, true]) {
      const errors: string[] = [];
      const effect = kit.RuntimeEffect.Make(source(lite), (e: string) => errors.push(e));
      expect(errors).toEqual([]);
      expect(effect).not.toBeNull();
    }
  });
});

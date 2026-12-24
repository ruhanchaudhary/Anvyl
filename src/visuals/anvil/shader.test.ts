import { ANVYL_MARK_PATH } from '../../components/logo/AnvylLogo';
import { anvilShader, BLOCKS } from './shader';

describe('anvil shader', () => {
  it('draws the same three blocks as the logo', () => {
    // The logo uses M, H, V and L; walk it to get each block's corners.
    const blocks: number[][][] = [];
    let x = 0;
    let y = 0;
    for (const [, command, args] of ANVYL_MARK_PATH.matchAll(/([MHVLZ])([^MHVLZ]*)/g)) {
      if (command === 'Z') continue;
      const [a = 0, b = 0] = (args ?? '').trim().split(/\s+/).map(Number);
      if (command === 'H') x = a;
      else if (command === 'V') y = a;
      else [x, y] = [a, b];
      if (command === 'M') blocks.push([]);
      blocks[blocks.length - 1]?.push([x, y]);
    }
    expect(BLOCKS).toEqual(blocks);
  });

  it('leaves the mist out of lite mode', () => {
    expect(anvilShader(false)).toContain('rainbow');
    expect(anvilShader(true)).not.toContain('rainbow');
  });
});

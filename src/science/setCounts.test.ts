import type { SetType } from '../db/types';
import { countSets } from './setCounts';

const done = (setType: SetType) => ({ setType, completedAt: '2026-12-21T10:00:00.000Z' });

describe('countSets', () => {
  it('leaves out warmups and keeps drop sets apart', () => {
    const sets = [done('warmup'), done('working'), done('working'), done('drop')];
    expect(countSets(sets)).toEqual({ working: 2, drop: 1 });
  });

  it('counts nothing for no sets, only warmups, or sets that were not done', () => {
    expect(countSets([])).toEqual({ working: 0, drop: 0 });
    expect(countSets([done('warmup')])).toEqual({ working: 0, drop: 0 });
    expect(countSets([{ setType: 'working', completedAt: null }])).toEqual({ working: 0, drop: 0 });
  });
});

import * as Haptics from 'expo-haptics';

import { burstHaptic, restHaptic, setHaptic, stepHaptic } from './haptics';

jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Heavy: 'heavy', Medium: 'medium', Light: 'light', Soft: 'soft' },
  impactAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
}));

const impact = jest.mocked(Haptics.impactAsync);
const tick = jest.mocked(Haptics.selectionAsync);
const styles = () => impact.mock.calls.map(([style]) => style);

beforeEach(() => {
  jest.useFakeTimers();
  impact.mockClear();
  tick.mockClear();
});
afterEach(() => {
  jest.runAllTimers();
  jest.useRealTimers();
});

describe('burstHaptic', () => {
  it('hits once, then settles with more taps at higher levels', () => {
    const taps = [1, 2, 3, 4].map((level) => {
      impact.mockClear();
      tick.mockClear();
      burstHaptic(level, false);
      expect(styles()).toEqual(['heavy']);
      jest.runAllTimers();
      return impact.mock.calls.length + tick.mock.calls.length - 1;
    });
    expect(taps).toEqual([2, 2, 3, 4]);
    expect(styles()).toEqual(['heavy', 'medium', 'light', 'soft']);
  });

  it('is one hit with reduce motion', () => {
    burstHaptic(4, true);
    jest.runAllTimers();
    expect(styles()).toEqual(['heavy']);
    expect(tick).not.toHaveBeenCalled();
  });

  it("stops settling when the next set is logged, so the two don't overlap", () => {
    burstHaptic(4, false);
    jest.advanceTimersByTime(130);
    setHaptic(0.2);
    jest.runAllTimers();
    expect(styles()).toEqual(['heavy', 'medium', 'light']);
    expect(tick).not.toHaveBeenCalled();
  });
});

describe('restHaptic', () => {
  // The clock starts over in each test, so forget what played in the last one.
  beforeEach(() => {
    setHaptic(0);
    jest.advanceTimersByTime(100);
    impact.mockClear();
  });

  it('knocks three times, and keeps small ticks out of the way', () => {
    restHaptic();
    jest.advanceTimersByTime(230);
    stepHaptic();
    expect(tick).not.toHaveBeenCalled();
    jest.advanceTimersByTime(300);
    expect(styles()).toEqual(['medium', 'medium', 'medium']);
    stepHaptic();
    expect(tick).toHaveBeenCalledTimes(1);
  });

  it('waits until a level-up has settled', () => {
    burstHaptic(4, false);
    restHaptic();
    jest.advanceTimersByTime(460);
    const settled = styles().length;
    expect(tick).toHaveBeenCalledTimes(1);
    jest.runAllTimers();
    expect(styles().slice(settled)).toEqual(['medium', 'medium', 'medium']);
  });

  it('is cut short by logging a set', () => {
    restHaptic();
    jest.advanceTimersByTime(10);
    setHaptic(1);
    jest.runAllTimers();
    expect(styles()).toEqual(['medium', 'heavy']);
  });
});

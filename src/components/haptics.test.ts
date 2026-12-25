import * as Haptics from 'expo-haptics';

import { burstHaptic, setHaptic } from './haptics';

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

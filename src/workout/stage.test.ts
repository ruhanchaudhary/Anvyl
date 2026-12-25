import { layout } from '../theme/tokens';
import { anvilHeight } from './stage';

const phone = { windowHeight: 860, insets: 72, fontScale: 1, keyboardOpen: false };

describe('anvilHeight', () => {
  it('is large on an ordinary phone and never larger than the most', () => {
    expect(anvilHeight(phone)).toBe(layout.anvilMax);
    expect(anvilHeight({ ...phone, windowHeight: 1200 })).toBe(layout.anvilMax);
  });

  it('gives way to the logger on a short phone and with large text', () => {
    const short = anvilHeight({ ...phone, windowHeight: 700 });
    expect(short).toBeLessThan(layout.anvilMax);
    expect(short).toBeGreaterThan(layout.anvilMin);
    expect(anvilHeight({ ...phone, windowHeight: 700, fontScale: 1.5 })).toBeLessThan(
      anvilHeight({ ...phone, windowHeight: 700 }),
    );
  });

  it('keeps room for "Next exercise" on an ordinary phone, but not by shrinking to a sliver', () => {
    // 456 for the logger and 88 for the button and its gap.
    for (const windowHeight of [812, 860, 932]) {
      expect(windowHeight - 72 - anvilHeight({ ...phone, windowHeight })).toBeGreaterThanOrEqual(
        456 + 88,
      );
    }
    expect(anvilHeight({ ...phone, windowHeight: 740 })).toBe(176);
  });

  it('never disappears, and is smallest with the keyboard open', () => {
    expect(anvilHeight({ ...phone, windowHeight: 300 })).toBe(layout.anvilMin);
    expect(anvilHeight({ ...phone, keyboardOpen: true })).toBe(layout.anvilKeyboard);
  });
});

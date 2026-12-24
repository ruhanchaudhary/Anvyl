import { layout } from '../theme/tokens';
import { anvilHeight } from './stage';

const phone = { windowHeight: 780, insets: 48, fontScale: 1, keyboardOpen: false };

describe('anvilHeight', () => {
  it('is large on an ordinary phone and never larger than the most', () => {
    expect(anvilHeight(phone)).toBe(layout.anvilMax);
    expect(anvilHeight({ ...phone, windowHeight: 1200 })).toBe(layout.anvilMax);
  });

  it('gives way to the logger on a short phone and with large text', () => {
    const short = anvilHeight({ ...phone, windowHeight: 640 });
    expect(short).toBeLessThan(layout.anvilMax);
    expect(short).toBeGreaterThan(layout.anvilMin);
    expect(anvilHeight({ ...phone, windowHeight: 700, fontScale: 1.5 })).toBeLessThan(
      anvilHeight({ ...phone, windowHeight: 700 }),
    );
  });

  it('never disappears, and is smallest with the keyboard open', () => {
    expect(anvilHeight({ ...phone, windowHeight: 300 })).toBe(layout.anvilMin);
    expect(anvilHeight({ ...phone, keyboardOpen: true })).toBe(layout.anvilKeyboard);
  });
});

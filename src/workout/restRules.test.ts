import {
  adjustedEnd,
  alertsInApp,
  clockText,
  nextTick,
  REST_DEFAULTS,
  restAfter,
  secondsLeft,
  shouldAsk,
  spokenTime,
} from './restRules';

const at = (seconds: number) => new Date(Date.UTC(2026, 11, 25, 12) + seconds * 1000);

it('rests 3:00 after compound sets and 1:30 after isolation, but not after warmups', () => {
  expect(restAfter('working', 'compound', REST_DEFAULTS)).toBe(180);
  expect(restAfter('drop', 'isolation', REST_DEFAULTS)).toBe(90);
  expect(restAfter('warmup', 'compound', REST_DEFAULTS)).toBeNull();
});

it('counts down in whole seconds, reaching 0 only at the end', () => {
  expect([0, 0.2, 1, 89.5, 90, 500].map((s) => secondsLeft(at(90), at(s)))).toEqual([
    90, 90, 89, 1, 0, 0,
  ]);
  for (const s of [0, 0.25, 88.999]) {
    const now = at(s);
    const then = new Date(now.getTime() + nextTick(at(90), now));
    expect(secondsLeft(at(90), then)).toBe(secondsLeft(at(90), now) - 1);
  }
});

it('adds and takes off time, ends when nothing is left, and starts from now once over', () => {
  expect(adjustedEnd(at(90), at(10), 15)).toEqual(at(105));
  expect(adjustedEnd(at(90), at(10), -15)).toEqual(at(75));
  expect(adjustedEnd(at(90), at(80), -15)).toBeNull();
  expect(adjustedEnd(at(90), at(75), -15)).toBeNull();
  expect(adjustedEnd(at(90), at(200), 15)).toEqual(at(215));
  expect(adjustedEnd(at(90), at(200), -15)).toBeNull();
});

it('writes and says the time', () => {
  expect([0, 9, 60, 161, 900].map(clockText)).toEqual(['0:00', '0:09', '1:00', '2:41', '15:00']);
  expect([0, 1, 60, 161].map(spokenTime)).toEqual([
    '0 seconds',
    '1 second',
    '1 minute',
    '2 minutes 41 seconds',
  ]);
});

describe('the alert in the app', () => {
  it('comes if the app was open when rest ended, also if the timer ran a little late', () => {
    expect(alertsInApp(at(90), at(90), at(0))).toBe(true);
    expect(alertsInApp(at(90), at(92), at(90))).toBe(true);
    expect(alertsInApp(at(90), at(89.9), at(0))).toBe(false);
  });

  it('never comes in the background, or on opening the app after rest ended', () => {
    expect(alertsInApp(at(90), at(90), null)).toBe(false);
    expect(alertsInApp(at(90), at(90.5), at(90.4))).toBe(false);
    expect(alertsInApp(at(90), at(4000), at(3999))).toBe(false);
    // The app stayed in front, but the phone was asleep.
    expect(alertsInApp(at(90), at(4000), at(0))).toBe(false);
  });
});

it('asks about notifications once, and only if the phone still can', () => {
  expect(shouldAsk('ask', 'undecided')).toBe(true);
  expect(shouldAsk('ask', 'granted')).toBe(false);
  expect(shouldAsk('ask', 'denied')).toBe(false);
  expect(shouldAsk('ask', 'unavailable')).toBe(false);
  expect(shouldAsk('off', 'undecided')).toBe(false);
  expect(shouldAsk('on', 'undecided')).toBe(false);
});

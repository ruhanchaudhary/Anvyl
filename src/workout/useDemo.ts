import { useCallback, useEffect, useRef, useState } from 'react';

import { logHeat, type Reached } from '../science/levelUp';
import { nextPlace, setFlare, workoutHeat } from '../science/workoutHeat';
import { DEMO_PLANS, DEMO_SECONDS, demoMoment, type DemoKind } from './demo';
import { rirText } from './format';

const TICK_MS = 200;

/** Plays a made-up workout through the real heat function. Nothing is saved. Development only. */
export function useDemo(onSet: (flare: number, burst: number | null) => void) {
  const [playing, setPlaying] = useState<{ kind: DemoKind; seconds: number } | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const clear = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  }, []);
  useEffect(() => clear, [clear]);

  const play = (kind: DemoKind) => {
    clear();
    const from = Date.now();
    let done = 0;
    let reached: Reached | null = null;
    setPlaying({ kind, seconds: 0 });
    timer.current = setInterval(() => {
      const seconds = Math.min((Date.now() - from) / 1000, DEMO_SECONDS);
      const moment = demoMoment(kind, seconds);
      const { sets } = moment;
      const last = sets[sets.length - 1];
      if (last !== undefined && sets.length > done) {
        const earlier = sets.slice(0, done);
        const before = workoutHeat({ ...moment, sets: earlier });
        const result = logHeat(reached, kind, before, workoutHeat(moment));
        reached = result.reached;
        onSet(setFlare(last, nextPlace(earlier, last.exerciseId)), result.burst);
      }
      done = sets.length;
      setPlaying({ kind, seconds });
      // The last heat stays on screen until the demo is closed.
      if (seconds >= DEMO_SECONDS) clear();
    }, TICK_MS);
  };
  const stop = useCallback(() => {
    clear();
    setPlaying(null);
  }, [clear]);

  if (playing === null) return { heat: null, text: null, play, stop };
  const moment = demoMoment(playing.kind, playing.seconds);
  const last = moment.sets[moment.sets.length - 1];
  const minutes = Math.floor((moment.now.getTime() - moment.startedAt.getTime()) / 60_000);
  const lastText =
    last === undefined ? 'starting' : last.setType === 'warmup' ? 'warmup' : rirText(last.rir);
  return {
    heat: workoutHeat(moment),
    text: `Demo, not saved: ${minutes} min, set ${moment.sets.length} of ${DEMO_PLANS[playing.kind].sets.length}, ${lastText}`,
    play,
    stop,
  };
}

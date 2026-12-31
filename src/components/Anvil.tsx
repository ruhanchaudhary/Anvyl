import { View } from 'react-native';

import { useSettings } from '../db/useSettings';
import { useTheme } from '../theme';
import { useReducedMotion } from '../theme/useReducedMotion';
import { LEVEL_INDEX, levelIndex } from '../science/levelUp';
import type { BurningAnvilProps, Flare, Pulse } from '../visuals/anvil/BurningAnvil';
import {
  ANVIL_LOOK_DEFAULT,
  ANVIL_MARK_SHARE,
  WHITE_HOT_PULSE_SPEED,
  type Look,
} from '../visuals/presets';
import { SkiaPart } from '../visuals/SkiaPart';
import { useScreenActive } from '../visuals/useFrameLoop';
import { AnvylLogo } from './logo/AnvylLogo';

export type { Flare, Pulse };

export type AnvilProps = {
  /** The square canvas. The mark takes about 70% of it, leaving room for the light. */
  size: number;
  heat: number;
  flare?: Flare | null;
  calm?: boolean;
  /** Changes heat very slowly, after a workout. */
  cooling?: boolean;
  /** Written by the anvil, so the background can breathe in time with it. */
  pulse?: Pulse;
  /** Called once the live anvil is drawn. Something else then stands in for it until it is. */
  onReady?: () => void;
};

const WHITE_HOT_LOOK: Look = { ...ANVIL_LOOK_DEFAULT, pulseSpeed: WHITE_HOT_PULSE_SPEED };

const load = () =>
  import('../visuals/anvil/BurningAnvil').then((m) => ({ default: m.BurningAnvil }));

/**
 * The burning anvil with its approved look and the saved Lite mode. It follows reduce motion, and
 * pauses when its screen is covered or the app is in the background. Where Skia can't run, and
 * while it loads, the plain Anvyl mark stands in the same place.
 */
export function Anvil({
  size,
  heat,
  flare = null,
  calm = false,
  cooling = false,
  pulse,
  onReady,
}: AnvilProps) {
  const t = useTheme();
  const settings = useSettings();
  const active = useScreenActive();
  const reduceMotion = useReducedMotion();
  const mark = size * ANVIL_MARK_SHARE;
  const plain = onReady ? null : (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* The canvas centers the drawing, which sits one unit low in the logo's 48-unit grid. */}
      <View style={{ transform: [{ translateY: -mark / 48 }] }}>
        <AnvylLogo size={mark} color={t.colors.steel.anvilLight} />
      </View>
    </View>
  );
  const props: BurningAnvilProps = {
    heat,
    flare,
    calm,
    cooling,
    pulse,
    onReady,
    look: levelIndex(heat) >= LEVEL_INDEX.whiteHot ? WHITE_HOT_LOOK : ANVIL_LOOK_DEFAULT,
    width: size,
    height: size,
    reduceMotion,
    lite: settings.status === 'ready' && settings.settings.liteMode,
    active,
  };
  return <SkiaPart load={load} props={props} loading={plain} failed={() => plain} />;
}

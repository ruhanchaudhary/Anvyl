import type { MuscleKey } from '../../db/types';
import { useReducedMotion } from '../../theme/useReducedMotion';
import { useScreenActive } from '../useFrameLoop';
import { BodyMap, type BodyMapProps } from './BodyMap';

export type HeatMapProps = Pick<
  BodyMapProps,
  'sex' | 'side' | 'onSideChange' | 'width' | 'height' | 'lite'
> & {
  heat: Readonly<Partial<Record<MuscleKey, number>>>;
  selected: MuscleKey | null;
  onSelect: (muscle: MuscleKey | null) => void;
};

/**
 * The body map in heat colors. Import it only through `SkiaPart`: on web, nothing may import Skia
 * before Skia is ready.
 */
export default function HeatMap(props: HeatMapProps) {
  const reduceMotion = useReducedMotion();
  const active = useScreenActive();
  return <BodyMap {...props} reduceMotion={reduceMotion} active={active} />;
}

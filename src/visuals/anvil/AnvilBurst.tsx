import {
  Canvas,
  createPicture,
  PaintStyle,
  Picture,
  Skia,
  StrokeCap,
} from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { useTheme } from '../../theme';
import { heatColor, hexToRgb, smoothstep } from '../heat';
import { ANVIL_MARK_SHARE } from '../presets';
import { BURST_SECONDS, burstPlan, speckAt, specks } from './burst';
import { BLOCKS } from './shader';

export type AnvilBurstProps = {
  /** 1 (Warm) to 4 (White-hot). */
  level: number;
  /** Seconds since the strike. At rest it is `BURST_SECONDS` or more, and nothing is drawn. */
  clock: SharedValue<number>;
  /** The canvas, whose bottom edge nothing passes. */
  width: number;
  height: number;
  /** The anvil's center, and the size of the square canvas it is drawn in, as shown now. */
  place: SharedValue<{ x: number; y: number; size: number; floor: number }>;
  lite: boolean;
};

const MARK_SIZE = 48;
/** The middle of the top face from the anvil's center, in grid units. See `uOrigin`. */
const FACE = { x: 2, y: BLOCKS[0][0][1] - 25 };
/** Specks fade out over this many points above the floor, so they never cross the text below. */
const FLOOR_FADE = 28;

/** Sparks and dust from a hammer strike, drawn as one picture on the animation thread. */
export function AnvilBurst({ level, clock, width, height, place, lite }: AnvilBurstProps) {
  const { colors } = useTheme();
  const parts = useMemo(() => specks(burstPlan(level, lite)), [level, lite]);
  const hot = useMemo(() => colors.heat.map(hexToRgb), [colors]);
  const dust = useMemo(() => hexToRgb(colors.steel.anvilFace), [colors]);
  const paint = useMemo(() => {
    const p = Skia.Paint();
    p.setAntiAlias(true);
    p.setStyle(PaintStyle.Stroke);
    p.setStrokeCap(StrokeCap.Round);
    return p;
  }, []);

  const picture = useDerivedValue(() => {
    const seconds = clock.get();
    const { x, y, size, floor } = place.get();
    return createPicture(
      (canvas) => {
        if (seconds >= BURST_SECONDS) return;
        const unit = (size * ANVIL_MARK_SHARE) / MARK_SIZE;
        const [left, top] = [x + FACE.x * unit, y + FACE.y * unit];
        for (const part of parts) {
          const now = speckAt(part, seconds);
          if (now === null) continue;
          const tipY = top + now.y * unit;
          const clear = 1 - smoothstep(floor - FLOOR_FADE, floor, tipY);
          // Sparks leave white-hot and cool to a dull ember as they fade.
          const [r, g, b] = part.dust ? dust : heatColor(hot, now.heat * 1.15);
          const alpha = clear * (part.dust ? 0.75 * now.heat : Math.min(now.heat * 2.2, 1));
          if (alpha <= 0) continue;
          paint.setColor(Float32Array.of(r, g, b, alpha));
          paint.setStrokeWidth(2 * part.radius * unit * (0.5 + 0.5 * now.heat));
          canvas.drawLine(
            left + now.tailX * unit,
            top + now.tailY * unit,
            // A line needs some length to show its round ends.
            left + now.x * unit + 0.01,
            tipY,
            paint,
          );
        }
      },
      { width, height },
    );
  });

  return (
    <Canvas style={{ width, height }} colorSpace="srgb">
      <Picture picture={picture} />
    </Canvas>
  );
}

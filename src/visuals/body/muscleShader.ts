import { MUSCLE_KEYS } from '../../db/types';
import { metalFunctions } from '../metalShader';

/** Muscle numbers and grain are stored in an image, which holds 0 to 255. */
export const ID_STEP = 8;

/**
 * Every muscle as heated metal, in one pass. Two pictures baked from the artwork say what is
 * where, in the artwork's units:
 * - uRelief: red is how far inside a muscle, from 0 at its edge to 1 at its core; green covers the
 *   muscle; blue covers the muscle and its outline.
 * - uParts: red is which muscle (1 for the first, times ID_STEP), green the direction its fibers
 *   run (0 to 1 is half a turn), blue how much of the muscle's heat this part shows.
 *
 * By heat, a muscle glows like hot metal. By level, it is lit in the color of its level, in `uTint`,
 * and `uHeat` is how far that light is turned on.
 *
 * The uniforms here must match the list in BodyMap.tsx.
 */
export function muscleShader(lite: boolean, mode: 'heat' | 'levels'): string {
  return `
uniform shader uRelief;
uniform shader uParts;
uniform float uHeat[${MUSCLE_KEYS.length}];
${mode === 'levels' ? `uniform float3 uTint[${MUSCLE_KEYS.length}];` : ''}
uniform float uBeat;     // the pulse right now, -1 to 1
uniform float uTime;     // seconds
uniform float uTurn;     // how far the figure is turned, -1 to 1
uniform float3 cLight;
uniform float3 cFace;
uniform float3 cDark;
uniform float3 cOutline;
uniform float3 cFirst;
uniform float3 c0;
uniform float3 c1;
uniform float3 c2;
uniform float3 c3;
uniform float3 c4;
${metalFunctions(lite)}
half4 main(float2 p) {
  float3 relief = float3(uRelief.eval(p).rgb);
  if (relief.b < 0.004) return half4(0.0);
  float3 part = float3(uParts.eval(p).rgb);
  int id = int(part.r * 255.0 / ${ID_STEP.toFixed(1)} + 0.5) - 1;
  float h = 0.0;
  float3 tint = float3(0.0);
  for (int i = 0; i < ${MUSCLE_KEYS.length}; i++) {
    if (i == id) {
      h = uHeat[i];
      ${mode === 'levels' ? 'tint = uTint[i];' : ''}
    }
  }
  ${mode === 'heat' ? 'h *= part.b;' : ''}

  // The slope of the surface: each muscle is a rounded plate of forged steel.
  float core = relief.r;
  float2 slope = float2(float(uRelief.eval(p + float2(1.6, 0.0)).r) - core,
                        float(uRelief.eval(p + float2(0.0, 1.6)).r) - core) * 5.0;
  // The light stays still while the figure turns, so it slides across the surface.
  float lit = clamp(dot(-slope, float2(-0.5 + uTurn * 0.9, -0.85)), -1.0, 1.0);

  // Fibers run along the muscle.
  float turn = part.g * 3.14159;
  float2 along = float2(cos(turn), sin(turn));
  float2 q = float2(dot(p, along), dot(p, float2(-along.y, along.x)));
  float fiber = ${
    lite
      ? 'noise(q * float2(0.03, 0.3))'
      : '0.6 * noise(q * float2(0.022, 0.27)) + 0.4 * noise(q * float2(0.05, 0.62) + 9.0)'
  };

  float3 steel = mix(cDark, cFace, 0.35 + 0.65 * core);
  steel *= 1.0 + (fiber - 0.5) * 0.5;
  steel = mix(steel, cLight, max(lit, 0.0) * 0.55);
  steel = mix(steel, cDark * 0.45, max(-lit, 0.0) * 0.6);

${mode === 'heat' ? HEATED : LEVEL}
  color = clamp(mix(color, seam, ring), 0.0, 1.0);
  return half4(half3(color * relief.b), half(relief.b));
}
`;
}

const HEATED = `
  // Heat starts in the core and works outward. The rim is thinner, so it is always cooler.
  float share = smoothstep(0.7, 1.0, h);
  float spread = 2.0 * h * (1.0 - h);
  float uneven = cloud(p * 0.028 + float2(float(id) * 3.7, uTime * 0.05)) - 0.5;
  // A little heat warms a muscle evenly. The hot core only stands out from about 20%.
  float focus = 0.3 + 0.7 * smoothstep(0.1, 0.45, h);
  float t = h + spread * ((core - 0.45) * 0.9 + uneven * 0.6) * focus + uneven * 0.14 * h;
  t -= (1.0 - core) * (1.0 - core) * 0.42 * h * focus;
  // Grooves between the fibers are deeper and darker, even when white-hot.
  float groove = smoothstep(0.52, 0.2, fiber);
  t -= groove * (0.13 + 0.1 * (1.0 - core)) * h;
  t *= 1.0 + 0.1 * uBeat * share;

  float3 hot = glowColor(t);
  hot *= 1.0 + 0.22 * lit * (1.0 - 0.6 * h);
  // Past white, the core burns out to a purer white and beats with the pulse.
  float blaze = smoothstep(0.86, 1.02, t) * share;
  hot += float3(0.1, 0.09, 0.09) * blaze * (0.75 + 0.5 * uBeat);
  float glow = smoothstep(0.0, 0.2, t) * smoothstep(0.0, 0.06, h);
  float3 color = mix(steel, hot, glow);

  // The outline is steel around cold muscle, and a dark red seam around a hot one.
  float ring = 1.0 - clamp(relief.g / max(relief.b, 0.004), 0.0, 1.0);
  float3 seam = mix(cOutline, glowColor(h * 0.5) * 0.7, smoothstep(0.05, 0.35, h));
`;

// One steady color per level. The metal still shows, but the color must stay easy to tell apart.
const LEVEL = `
  float3 lamp = tint * (0.5 + 0.5 * core) * (0.86 + 0.28 * fiber);
  lamp = mix(lamp, float3(1.0), 0.16 * core * core + 0.12 * max(lit, 0.0));
  lamp *= 1.0 - 0.25 * max(-lit, 0.0);
  float3 color = mix(steel, lamp, h);

  float ring = 1.0 - clamp(relief.g / max(relief.b, 0.004), 0.0, 1.0);
  float3 seam = mix(cOutline, tint * 0.45, h);
`;

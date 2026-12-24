/**
 * The burning anvil, drawn by one shader. It works out each pixel's distance to the three blocks
 * of the Anvyl mark, so the bevels, the cooler edges and the spilled light need no blurs.
 * Positions are in the mark's own 48-unit grid (see ANVYL_MARK_PATH); a test checks the corners.
 */

type Corner = readonly [number, number];
type Block = readonly [Corner, Corner, Corner, Corner];

/** The three blocks, clockwise from the top left: face with horn, waist, base. */
export const BLOCKS: readonly [Block, Block, Block] = [
  [
    [2, 8],
    [46, 8],
    [46, 18],
    [12, 18],
  ],
  [
    [18, 22],
    [36, 22],
    [36, 30],
    [18, 30],
  ],
  [
    [14, 34],
    [40, 34],
    [44, 42],
    [10, 42],
  ],
];

const point = ([x, y]: Corner) => `float2(${x.toFixed(1)}, ${y.toFixed(1)})`;
const block = (corners: Block) => `quad(p, ${corners.map(point).join(', ')})`;

export function anvilShader(lite: boolean): string {
  return `
uniform float2 uSize;     // canvas size
uniform float2 uOrigin;   // where the 48-unit grid starts
uniform float uScale;     // canvas points per grid unit
uniform float uSoft;      // half a pixel, in grid units
uniform float uHeat;      // 0 to 1
uniform float uBeat;      // the pulse right now, already scaled by heat
uniform float uTime;      // seconds
uniform float uGlow;      // reach of the spilled light, in grid units
uniform float uMist;      // 0 to 1
uniform float3 cLight;
uniform float3 cFace;
uniform float3 cDark;
uniform float3 cFirst;
uniform float3 c0;
uniform float3 c1;
uniform float3 c2;
uniform float3 c3;
uniform float3 c4;

float hash(float2 p) {
  float3 q = fract(float3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + float2(1.0, 0.0)), f.x),
             mix(hash(i + float2(0.0, 1.0)), hash(i + float2(1.0, 1.0)), f.x), f.y);
}
float cloud(float2 p) {
  return ${
    lite ? 'noise(p)' : '0.55 * noise(p) + 0.3 * noise(p * 2.1 + 7.3) + 0.15 * noise(p * 4.3 + 1.7)'
  };
}

float edge(float2 p, float2 a, float2 b, float nearest) {
  float2 e = b - a;
  float2 v = p - a;
  float2 w = v - e * clamp(dot(v, e) / dot(e, e), 0.0, 1.0);
  return min(nearest, dot(w, w));
}
float side(float2 p, float2 a, float2 b) {
  float2 e = b - a;
  float2 v = p - a;
  return e.x * v.y - e.y * v.x;
}
// Signed distance to a four-cornered block: negative inside.
float quad(float2 p, float2 a, float2 b, float2 c, float2 d) {
  float n = edge(p, a, b, 1.0e6);
  n = edge(p, b, c, n);
  n = edge(p, c, d, n);
  n = edge(p, d, a, n);
  float inside = min(min(side(p, a, b), side(p, b, c)), min(side(p, c, d), side(p, d, a)));
  return inside > 0.0 ? -sqrt(n) : sqrt(n);
}
// A small radius softens the corners like worn steel.
float anvil(float2 p) {
  return min(min(${block(BLOCKS[0])}, ${block(BLOCKS[1])}), ${block(BLOCKS[2])}) - 0.22;
}

// How hot the metal is at a point. Heat starts where the hammer lands, in the middle of the
// face, then runs out to the horn and heel and down into the base, crossing each gap late.
float heatAt(float2 p) {
  float reach = length((p - float2(26.0, 12.0)) * float2(0.92, 0.85)) / 27.0;
  reach += 0.12 * smoothstep(19.0, 21.0, p.y) + 0.14 * smoothstep(31.0, 33.0, p.y);
  float spread = 2.0 * uHeat * (1.0 - uHeat);
  float uneven = cloud(p * float2(0.1, 0.16) + float2(3.1, uTime * 0.03)) - 0.5;
  return uHeat + spread * (0.62 - reach + uneven * 0.4) + uneven * 0.1 * uHeat
         - reach * 0.1 * uHeat;
}

float3 glowColor(float t) {
  float3 c = mix(cFirst, c0, smoothstep(0.16, 0.42, t));
  c = mix(c, c1, smoothstep(0.38, 0.54, t));
  c = mix(c, c2, smoothstep(0.52, 0.68, t));
  c = mix(c, c3, smoothstep(0.66, 0.83, t));
  return mix(c, c4, smoothstep(0.78, 0.95, t));
}

float3 metal(float2 p, float d) {
  // Which way the nearest edge faces, for the bevel.
  float s = 0.25;
  float2 n = float2(anvil(p + float2(s, 0.0)) - d, anvil(p + float2(0.0, s)) - d) / s;
  float rim = exp(d / 0.55);
  float lit = dot(n, float2(-0.45, -0.89));

  float3 steel = mix(cFace, cDark, 0.85 * smoothstep(6.0, 46.0, p.y + (p.x - 24.0) * 0.12));
  steel += (noise(p * float2(0.5, 9.0)) - 0.5) * 0.035;
  steel += (noise(p * 3.0) - 0.5) * 0.02;
  steel = mix(steel, cLight, rim * max(lit, 0.0) * 0.75);
  steel = mix(steel, cDark * 0.5, rim * max(-lit, 0.0) * 0.8);

  // Edges and corners lose heat first.
  float t = heatAt(p) - (0.14 * exp(d / 0.9) + 0.1 * exp(d / 3.0)) * uHeat;
  t *= 1.0 + 0.09 * uBeat;
  float3 hot = glowColor(t);
  // Dark scale that forms on hot steel and burns off near white heat.
  float scale = smoothstep(0.3, 0.9, noise(p * float2(0.45, 0.8) + 11.0) * 0.6
                                     + noise(p * float2(1.6, 3.0)) * 0.4);
  hot *= 1.0 - 0.22 * scale * smoothstep(0.15, 0.35, t) * (1.0 - smoothstep(0.5, 0.85, t));
  // Brush marks stay faintly visible in the glow, so it still reads as steel.
  hot *= 1.0 + (noise(p * float2(0.5, 9.0)) - 0.5) * 0.07;
  // The bevel still catches the light, less and less as the metal lights itself.
  hot *= 1.0 + 0.16 * rim * lit;
  return mix(steel, hot, smoothstep(0.08, 0.36, t));
}

half4 main(float2 xy) {
  float2 p = (xy - uOrigin) / uScale;
  float d = anvil(p);
  float cover = smoothstep(uSoft, -uSoft, d);
  float3 color = float3(0.0);
  float alpha = 0.0;

  if (cover < 1.0) {
    // Light reaching the air, colored by the metal nearest to it.
    float t = heatAt(p);
    float out1 = max(d, 0.0);
    float strength = smoothstep(0.22, 1.0, t) * (1.0 + 0.55 * uBeat);
    float fall = 0.45 * exp(-out1 / (0.25 * uGlow + 0.2)) + 0.26 * exp(-out1 / (uGlow + 0.2));
    color = glowColor(t * 0.86) * strength * fall;
${
  lite
    ? ''
    : `
    float top = smoothstep(0.86, 1.0, uHeat) * uMist;
    if (top > 0.0) {
      float2 q = p * 0.06 + float2(sin(uTime * 0.11) * 0.3, uTime * 0.05);
      float drift = cloud(q + 0.9 * cloud(q * 1.3 + float2(uTime * 0.02, 4.0)));
      // It gathers above the face and thins out sideways and below.
      float rise = exp(-out1 / 9.0) * smoothstep(30.0, 4.0, p.y) * smoothstep(0.0, 3.0, out1)
                   * smoothstep(30.0, 14.0, abs(p.x - 24.0));
      float hue = drift * 0.9 + p.x * 0.02 - p.y * 0.012 - uTime * 0.015;
      float3 rainbow = 0.5 + 0.5 * cos(6.2832 * (hue + float3(0.0, 0.33, 0.67)));
      float amount = smoothstep(0.25, 0.8, drift) * rise * top * 0.72;
      color += mix(float3(0.75), rainbow, 0.6) * amount * (1.0 + 0.2 * uBeat);
    }`
}
    // Fade out before the canvas ends, so the light has no visible border.
    float2 border = min(xy, uSize - xy) / (0.16 * min(uSize.x, uSize.y));
    color *= smoothstep(0.0, 1.0, min(border.x, border.y));
    // Fine grain hides banding in the dark.
    color += (hash(xy * 1.7) - 0.5) / 160.0 * step(0.004, max(color.r, max(color.g, color.b)));
    color = clamp(color, 0.0, 1.0);
    alpha = max(color.r, max(color.g, color.b));
  }
  if (cover > 0.0) {
    color = mix(color, clamp(metal(p, d), 0.0, 1.0), cover);
    alpha = mix(alpha, 1.0, cover);
  }
  return half4(half3(color), half(alpha));
}
`;
}

/**
 * Shader code shared by the anvil and the body map, so both are the same metal. Whatever includes
 * it must declare the colors `cFirst` and `c0` to `c4` first.
 */
export function metalFunctions(lite: boolean): string {
  return `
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
// The color of metal at a temperature: dull red, orange, then white-hot.
float3 glowColor(float t) {
  float3 c = mix(cFirst, c0, smoothstep(0.16, 0.42, t));
  c = mix(c, c1, smoothstep(0.38, 0.54, t));
  c = mix(c, c2, smoothstep(0.52, 0.68, t));
  c = mix(c, c3, smoothstep(0.66, 0.83, t));
  return mix(c, c4, smoothstep(0.78, 0.95, t));
}
`;
}

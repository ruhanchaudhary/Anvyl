/**
 * The workout's background: near-black steel warming to a dull ember, strongest around the anvil.
 * Never brighter than `uEmber`, whose contrast with text is tested. Lite mode is a plain gradient.
 */
export function backdropShader(lite: boolean): string {
  return `
uniform float2 uSize;
uniform float uAnvil;     // how far down the anvil is
uniform float uAmount;    // 0 to 1
uniform float uReach;     // the share of the glow at the far end of the screen
uniform float3 cBg;
uniform float3 cEmber;

half4 main(float2 xy) {
${
  lite
    ? `
  float fall = 1.0 - smoothstep(uAnvil, uSize.y, xy.y);
  return half4(half3(mix(cBg, cEmber, uAmount * mix(uReach, 1.0, fall))), 1.0);`
    : `
  float2 far = (xy - float2(uSize.x * 0.5, uAnvil)) / float2(uSize.x * 0.9, uSize.y * 0.55);
  float fall = exp(-dot(far, far));
  float3 color = mix(cBg, cEmber, uAmount * mix(uReach, 1.0, fall));
  // Fine grain hides banding in the dark. It only ever darkens.
  float3 q = fract(float3(xy.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  color -= fract((q.x + q.y) * q.z) / 200.0;
  return half4(half3(max(color, 0.0)), 1.0);`
}
}
`;
}

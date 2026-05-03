// Fragment shader extension for the lock body's brushed-metal look.
// Adds Fresnel rim lighting and a subtle scratched-noise pattern.

varying vec3 vMetalNormal;
varying vec3 vMetalViewPos;

float scratchNoise(vec2 uv) {
  return fract(sin(dot(uv, vec2(12.9898, 78.233))) * 43758.5453);
}

vec3 applyMetalEffect(vec3 baseColor) {
  vec3 viewDir = normalize(-vMetalViewPos);
  float fresnel = pow(1.0 - max(dot(viewDir, vMetalNormal), 0.0), 3.0);
  vec3 rim = vec3(0.55, 0.62, 0.72) * fresnel * 0.35;

  // Faint scratched-metal noise to break up uniform shading.
  float n = scratchNoise(vMetalNormal.xy * 80.0) * 0.04;

  return baseColor + rim + vec3(n);
}

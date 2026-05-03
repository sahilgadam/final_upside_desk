// Vertex shader extension for the lock body's brushed-metal look.
// Injected into MeshStandardMaterial via onBeforeCompile so PBR lighting
// continues to apply on top.

varying vec3 vMetalNormal;
varying vec3 vMetalViewPos;

void main_metal() {
  vMetalNormal = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vMetalViewPos = mv.xyz;
}

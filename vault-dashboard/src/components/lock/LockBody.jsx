import React, { useMemo, forwardRef } from 'react';
import * as THREE from 'three';

/**
 * Static padlock body: squat cylinder housing + torus shackle.
 * The shackle is exposed via ref so the unlock sequence can translate it.
 */
const LockBody = forwardRef(function LockBody(_, shackleRef) {
  const housingGeo = useMemo(
    () => new THREE.CylinderGeometry(1.4, 1.4, 1.7, 64, 1, false),
    [],
  );
  const housingEdgeGeo = useMemo(
    () => new THREE.TorusGeometry(1.4, 0.04, 16, 64),
    [],
  );
  const shackleGeo = useMemo(
    () => new THREE.TorusGeometry(0.7, 0.13, 24, 48, Math.PI),
    [],
  );

  const housingMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#3b4453',
        metalness: 0.7,
        roughness: 0.32,
        emissive: '#0a0d12',
        emissiveIntensity: 0.4,
      }),
    [],
  );

  const shackleMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#c4ccd8',
        metalness: 0.95,
        roughness: 0.16,
      }),
    [],
  );

  const edgeMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#1a1f28',
        metalness: 0.6,
        roughness: 0.5,
      }),
    [],
  );

  return (
    <group>
      {/* Body housing — rotated so the round face points at the camera */}
      <mesh
        geometry={housingGeo}
        material={housingMat}
        rotation-x={Math.PI / 2}
      />
      {/* Subtle dark rim around the front face for definition */}
      <mesh geometry={housingEdgeGeo} material={edgeMat} position-z={0.85} />
      <mesh geometry={housingEdgeGeo} material={edgeMat} position-z={-0.85} />

      {/* Shackle — sits above the body, rotated to face the camera */}
      <mesh
        ref={shackleRef}
        geometry={shackleGeo}
        material={shackleMat}
        position={[0, 1.05, 0]}
        rotation={[0, 0, Math.PI]}
      />
      {/* The two shackle pegs that anchor it into the body */}
      <mesh position={[-0.7, 0.95, 0]}>
        <cylinderGeometry args={[0.13, 0.13, 0.45, 24]} />
        <primitive object={shackleMat} attach="material" />
      </mesh>
      <mesh position={[0.7, 0.95, 0]}>
        <cylinderGeometry args={[0.13, 0.13, 0.45, 24]} />
        <primitive object={shackleMat} attach="material" />
      </mesh>
    </group>
  );
});

export default LockBody;

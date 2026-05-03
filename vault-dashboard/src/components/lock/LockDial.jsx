import React, { useMemo, forwardRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

/**
 * Combination dial mounted flush to the front face. Rotates continuously in
 * idle state. Anime.js can mutate `dialRef.current.rotation.z` directly to
 * drive the unlock sequence.
 */
const LockDial = forwardRef(function LockDial({ idle = true }, ref) {
  const discGeo = useMemo(
    () => new THREE.CylinderGeometry(1.12, 1.12, 0.18, 96),
    [],
  );
  const discMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#525d70',
        metalness: 0.8,
        roughness: 0.38,
      }),
    [],
  );
  const ringGeo = useMemo(
    () => new THREE.TorusGeometry(1.16, 0.04, 12, 64),
    [],
  );
  const ringMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#252b35',
        metalness: 0.6,
        roughness: 0.55,
      }),
    [],
  );

  // 24 small radial notches around the edge so rotation reads.
  const notchPositions = useMemo(() => {
    const positions = [];
    const count = 24;
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2;
      positions.push([Math.cos(a) * 1.04, Math.sin(a) * 1.04]);
    }
    return positions;
  }, []);

  const notchMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#0a0c10',
        metalness: 0.4,
        roughness: 0.8,
      }),
    [],
  );

  // Center hub — small glossy bump
  const hubMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#6e7a8e',
        metalness: 0.9,
        roughness: 0.22,
      }),
    [],
  );

  useFrame(() => {
    if (idle && ref?.current) {
      ref.current.rotation.z += 0.003;
    }
  });

  return (
    <group ref={ref} position={[0, 0, 0.92]}>
      {/* Dark ring around dial edge */}
      <mesh geometry={ringGeo} material={ringMat} />
      {/* Disc face */}
      <mesh
        geometry={discGeo}
        material={discMat}
        rotation-x={Math.PI / 2}
      />
      {/* Edge notches */}
      {notchPositions.map(([x, y], i) => (
        <mesh key={i} position={[x, y, 0.01]} material={notchMat}>
          <boxGeometry args={[0.04, 0.1, 0.05]} />
        </mesh>
      ))}
      {/* Center hub */}
      <mesh material={hubMat} position={[0, 0, 0.12]}>
        <cylinderGeometry args={[0.18, 0.18, 0.12, 32]} />
      </mesh>
      {/* Tiny indicator notch at 12 o'clock */}
      <mesh material={hubMat} position={[0, 0.92, 0.13]}>
        <boxGeometry args={[0.06, 0.18, 0.04]} />
      </mesh>
    </group>
  );
});

export default LockDial;

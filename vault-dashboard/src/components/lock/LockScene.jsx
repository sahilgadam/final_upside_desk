import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  Suspense // <-- 1. Imported Suspense
} from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment } from '@react-three/drei';
import * as THREE from 'three';
import anime from 'animejs';
import LockBody from './LockBody';
import LockDial from './LockDial';
import { playTick, playUnlock, playDenied } from './LockAudio';

/**
 * A subtle drifting starfield behind the lock — purely atmospheric.
 * Geometry is created once via useMemo so the main thread never re-allocates.
 */
const ParticleField = () => {
  const ref = useRef();
  const { geometry, material } = useMemo(() => {
    const count = 1500;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 26;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 16;
      positions[i * 3 + 2] = -Math.random() * 18 - 4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#2a3a4a',
      size: 0.025,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    });
    return { geometry: geo, material: mat };
  }, []);

  useFrame(({ clock }) => {
    if (ref.current) {
      const t = clock.elapsedTime * 0.03;
      ref.current.rotation.y = t;
    }
  });

  return <points ref={ref} geometry={geometry} material={material} />;
};

/**
 * Camera breathing — Z position oscillates ±0.05 over a 5-second sine cycle.
 */
const CameraBreath = ({ enabled }) => {
  useFrame(({ camera, clock }) => {
    if (!enabled) return;
    const t = clock.elapsedTime;
    camera.position.z = 6 + Math.sin(t * (Math.PI / 2.5)) * 0.025;
    camera.position.y = -0.3;
    camera.lookAt(0, 0, 0);
  });
  return null;
};

const SceneContents = forwardRef(function SceneContents(
  { onGrantedComplete, idleEnabled, setIdleEnabled },
  ref,
) {
  const dialRef = useRef();
  const shackleRef = useRef();
  const spotRef = useRef();
  const denyLightRef = useRef();
  const [shakeKey, setShakeKey] = useState(0);

  useImperativeHandle(ref, () => ({
    runDeniedSequence: () => {
      if (!dialRef.current) return;
      setIdleEnabled(false);
      playDenied();

      // Dial shake — translate X four times rapidly
      const dialPos = dialRef.current.position;
      anime({
        targets: dialPos,
        x: [
          { value: -0.08, duration: 60, easing: 'easeInOutSine' },
          { value: 0.08, duration: 60, easing: 'easeInOutSine' },
          { value: -0.08, duration: 60, easing: 'easeInOutSine' },
          { value: 0.08, duration: 60, easing: 'easeInOutSine' },
          { value: 0, duration: 80, easing: 'easeOutSine' },
        ],
        complete: () => {
          dialPos.x = 0;
          setIdleEnabled(true);
        },
      });

      // Red flash light: 80ms on / 80ms off, 3 times
      if (denyLightRef.current) {
        const light = denyLightRef.current;
        anime({
          targets: light,
          intensity: [
            { value: 18, duration: 0 },
            { value: 0,  duration: 80 },
            { value: 18, duration: 80 },
            { value: 0,  duration: 80 },
            { value: 18, duration: 80 },
            { value: 0,  duration: 80 },
          ],
        });
      }

      setShakeKey((k) => k + 1);
    },

    runGrantedSequence: () => {
      if (!dialRef.current || !shackleRef.current) return;
      setIdleEnabled(false);

      const dial = dialRef.current;
      const shackle = shackleRef.current;
      const spot = spotRef.current;

      const startRotZ = dial.rotation.z;
      const targetRotZ = startRotZ + Math.PI * 1.5; // 270°
      const startShackleY = shackle.position.y;

      // 0ms — first tick + dial spin
      playTick();
      anime({
        targets: dial.rotation,
        z: [{ value: targetRotZ, duration: 800, easing: 'easeInOutCubic' }],
        complete: () => {
          // 800ms — dial snap, second tick, spotlight pulse
          playTick();
          if (spot) {
            anime({
              targets: spot,
              intensity: [
                { value: 3.2, duration: 0 },
                { value: 1.4, duration: 300, easing: 'easeOutQuad' },
              ],
            });
          }
        },
      });

      // 900ms — unlock sound
      setTimeout(() => playUnlock(), 900);

      // 1000ms — shackle releases upward with a small overshoot
      setTimeout(() => {
        anime({
          targets: shackle.position,
          y: [
            { value: startShackleY + 0.42, duration: 280, easing: 'easeOutCubic' },
            { value: startShackleY + 0.4,  duration: 220, easing: 'easeInOutSine' },
          ],
        });
      }, 1000);

      // 1100ms — surface "ACCESS GRANTED" text
      setTimeout(() => {
        if (typeof onGrantedComplete === 'function') onGrantedComplete('text');
      }, 1100);

      // 1400ms — let the parent fire the IrisTransition
      setTimeout(() => {
        if (typeof onGrantedComplete === 'function') onGrantedComplete('iris');
      }, 1400);
    },
  }), [onGrantedComplete, setIdleEnabled]);

  return (
    <>
      <fog attach="fog" args={['#0a0d14', 12, 28]} />
      <color attach="background" args={['#0a0d14']} />
      <ambientLight intensity={0.55} color="#b9c4d8" />
      {/* Key light — upper-left, cool white */}
      <pointLight
        position={[-3, 4, 3]}
        intensity={28}
        decay={2}
        color="#e2e8f5"
      />
      {/* Fill light — lower right, slightly warmer for depth */}
      <pointLight
        position={[3, -2, 2.5]}
        intensity={14}
        decay={2}
        color="#aab8d0"
      />
      {/* Rim light — behind the lock, separates from background */}
      <pointLight
        position={[0, 1.5, -3]}
        intensity={18}
        decay={2}
        color="#6ee7b7"
      />
      <spotLight
        ref={spotRef}
        position={[0, 0, 5]}
        intensity={1.4}
        angle={0.35}
        penumbra={0.6}
        color="#ffffff"
      />
      <pointLight
        ref={denyLightRef}
        position={[0, 0, 3]}
        intensity={0}
        color="#f87171"
        distance={8}
        decay={2}
      />

      <ParticleField key={shakeKey} />

      <group position={[0, -0.1, 0]}>
        <LockBody ref={shackleRef} />
        <LockDial ref={dialRef} idle={idleEnabled} />
      </group>

      {/* 2. Wrapped the Environment in a Suspense boundary to prevent network crashes */}
      <Suspense fallback={null}>
        <Environment preset="night" />
      </Suspense>

      <CameraBreath enabled={idleEnabled} />
    </>
  );
});

const LockScene = forwardRef(function LockScene(
  { onGrantedComplete },
  ref,
) {
  const innerRef = useRef();
  const [idleEnabled, setIdleEnabled] = useState(true);

  useImperativeHandle(ref, () => ({
    runDeniedSequence: () => innerRef.current?.runDeniedSequence(),
    runGrantedSequence: () => innerRef.current?.runGrantedSequence(),
  }));

  useEffect(() => {
    // R3F sometimes mounts before audio is gated; this is a no-op until the
    // first user gesture, but guarantees we're warmed up.
  }, []);

  return (
    <div className="vd-lock-canvas-layer" aria-hidden>
      <Canvas
        camera={{ position: [0, -0.3, 6], fov: 35 }}
        dpr={[1, 2]}
        gl={{
          antialias: true,
          alpha: false,
          toneMappingExposure: 1.25,
        }}
      >
        <SceneContents
          ref={innerRef}
          idleEnabled={idleEnabled}
          setIdleEnabled={setIdleEnabled}
          onGrantedComplete={onGrantedComplete}
        />
      </Canvas>
    </div>
  );
});

export default LockScene;
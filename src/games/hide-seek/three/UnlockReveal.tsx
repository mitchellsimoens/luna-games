import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { BoxGeometry, MeshStandardMaterial, type Group } from 'three';
import { ANIMALS, type AnimalId } from '../../../platform/avatars/animals';
import { AnimalModel } from './animalModels';

export const REVEAL_MS = 1800;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

function Card({ animal, onFinished }: { animal: AnimalId; onFinished(): void }) {
  const group = useRef<Group>(null);
  const finished = useRef(false);
  const geometry = useMemo(() => new BoxGeometry(2.2, 2.8, 0.12), []);
  const front = useMemo(() => new MeshStandardMaterial({ color: '#9b5cff', roughness: 0.5 }), []);
  const back = useMemo(() => new MeshStandardMaterial({ color: '#fff4d6', roughness: 0.6 }), []);
  useEffect(() => () => { geometry.dispose(); front.dispose(); back.dispose(); }, [geometry, front, back]);
  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const p = Math.min(1, (clock.elapsedTime * 1000) / REVEAL_MS);
    const e = easeOutCubic(p);
    g.rotation.y = e * Math.PI * 3; // three half-turns: ends showing the back, where the animal is
    g.scale.setScalar(0.3 + 0.7 * e);
    g.position.y = Math.sin(p * Math.PI) * 0.4;
    if (p >= 1 && !finished.current) {
      finished.current = true;
      onFinished();
    }
  });
  return (
    <group ref={group}>
      <mesh geometry={geometry} material={[back, back, back, back, front, back]} />
      <group rotation={[0, Math.PI, 0]} position={[0, -1, -0.1]}>
        <AnimalModel id={animal} scale={1.1} />
      </group>
    </group>
  );
}

export interface UnlockRevealProps {
  animal: AnimalId;
  onDone(): void;
}

export default function UnlockReveal({ animal, onDone }: UnlockRevealProps) {
  const [done, setDone] = useState(false);
  const name = ANIMALS.find((a) => a.id === animal)?.name ?? animal;
  const onDoneRef = useRef(onDone);
  useEffect(() => { onDoneRef.current = onDone; });
  return (
    <div className="unlock-reveal">
      <div className="unlock-reveal-canvas" aria-hidden="true">
        <Canvas frameloop={done ? 'demand' : 'always'} camera={{ position: [0, 0, 6], fov: 40 }} dpr={[1, 2]} gl={{ alpha: true }}>
          <ambientLight intensity={1.4} />
          <directionalLight position={[2, 4, 5]} intensity={2} />
          <Card animal={animal} onFinished={() => { setDone(true); onDoneRef.current(); }} />
        </Canvas>
      </div>
      <p className="unlock-line">New animal unlocked: {name}!</p>
    </div>
  );
}

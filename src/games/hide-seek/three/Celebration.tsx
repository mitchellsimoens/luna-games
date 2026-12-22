import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Color, type Group, InstancedMesh, MeshBasicMaterial, Object3D, BoxGeometry } from 'three';
import type { AnimalId } from '../../../platform/avatars/animals';
import { AnimalModel } from './animalModels';

export const CELEBRATION_MS = 2500;
const CONFETTI = 70;
const FALLBACK = ['#ffd23f', '#ff5fa2', '#3ec1ff', '#9b5cff', '#4be07a', '#ff8a3d'];

/** Region colours come from the themed surface (`.theme-root`), where the CSS variables are defined. */
export function paletteFromTheme(): string[] {
  const style = getComputedStyle(document.querySelector('.theme-root') ?? document.documentElement);
  const read = Array.from({ length: 10 }, (_, i) => style.getPropertyValue(`--region-${i}`).trim()).filter(Boolean);
  return read.length > 0 ? read : FALLBACK;
}

/** Deterministic pseudo-random in [0,1) so the layout is stable per index. */
const rnd = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

function Confetti({ palette }: { palette: string[] }) {
  const ref = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const geometry = useMemo(() => new BoxGeometry(0.14, 0.14, 0.02), []);
  const material = useMemo(() => new MeshBasicMaterial({ toneMapped: false }), []);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let i = 0; i < CONFETTI; i++) mesh.setColorAt(i, new Color(palette[i % palette.length]));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [palette]);
  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < CONFETTI; i++) {
      const speed = 0.9 + rnd(i, 1) * 0.8;
      const y = 4 - ((t * speed + rnd(i, 2) * 6) % 6);
      dummy.position.set((rnd(i, 3) - 0.5) * 7, y, (rnd(i, 4) - 0.5) * 3);
      dummy.rotation.set(t * (1 + rnd(i, 5)), t * (1 + rnd(i, 6)), 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geometry, material, CONFETTI]} frustumCulled={false} />;
}

function HoppingRing({ animal, count, hopping }: { animal: AnimalId; count: number; hopping: boolean }) {
  const refs = useRef<Array<Group | null>>([]);
  const radius = Math.min(2.6, 0.9 + count * 0.22);
  useFrame(({ clock }) => {
    refs.current.forEach((g, i) => {
      if (g) g.position.y = hopping ? Math.abs(Math.sin(clock.elapsedTime * 5 + i * 0.7)) * 0.5 : 0;
    });
  });
  return (
    <group position={[0, -1.6, 0]}>
      {Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2;
        return (
          <group key={i} position={[Math.sin(a) * radius, 0, Math.cos(a) * radius * 0.6]} rotation={[0, a * 0.3, 0]}>
            <group ref={(g) => { refs.current[i] = g; }}>
              <AnimalModel id={animal} scale={0.75} />
            </group>
          </group>
        );
      })}
    </group>
  );
}

export interface CelebrationProps {
  animal: AnimalId;
  count: number;
  onDone(): void;
}

export default function Celebration({ animal, count, onDone }: CelebrationProps) {
  const [done, setDone] = useState(false);
  const palette = useMemo(() => paletteFromTheme(), []);
  const onDoneRef = useRef(onDone);
  useEffect(() => { onDoneRef.current = onDone; });
  useEffect(() => {
    const id = setTimeout(() => {
      setDone(true);
      onDoneRef.current();
    }, CELEBRATION_MS);
    return () => clearTimeout(id);
  }, []);
  return (
    <div className="celebration-canvas" aria-hidden="true">
      <Canvas frameloop={done ? 'demand' : 'always'} camera={{ position: [0, 0.5, 8], fov: 45 }} dpr={[1, 2]} gl={{ alpha: true }}>
        <ambientLight intensity={1.4} />
        <directionalLight position={[3, 5, 4]} intensity={2} />
        <HoppingRing animal={animal} count={Math.max(1, count)} hopping={!done} />
        {!done && <Confetti palette={palette} />}
      </Canvas>
    </div>
  );
}

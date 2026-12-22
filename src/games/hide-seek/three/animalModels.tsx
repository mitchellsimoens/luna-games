import { MeshStandardMaterial, SphereGeometry, ConeGeometry } from 'three';
import type { AnimalId } from '../../../platform/avatars/animals';

type EarShape = 'cone' | 'round' | 'long' | 'floppy' | 'none';

interface Look {
  body: string;
  belly: string;
  ear: string;
  earShape: EarShape;
  beak?: string;
}

/** Cheap per-animal colour map: every animal is the same few spheres, dressed differently. */
export const LOOKS: Readonly<Record<AnimalId, Look>> = {
  cat: { body: '#f0a24b', belly: '#fff0d9', ear: '#e0883a', earShape: 'cone' },
  dog: { body: '#c99a6b', belly: '#f6e6d2', ear: '#8a5a34', earShape: 'floppy' },
  bunny: { body: '#f4f1ee', belly: '#ffffff', ear: '#f7b3cc', earShape: 'long' },
  fox: { body: '#ee7a2f', belly: '#fff4e6', ear: '#5a2d14', earShape: 'cone' },
  panda: { body: '#f7f7f7', belly: '#ffffff', ear: '#2b2b2b', earShape: 'round' },
  frog: { body: '#69c957', belly: '#d8f5b8', ear: '#4fa83f', earShape: 'round' },
  owl: { body: '#9b7653', belly: '#e8d3b0', ear: '#6e5237', earShape: 'cone', beak: '#f2b824' },
  penguin: { body: '#2f3a52', belly: '#ffffff', ear: '#2f3a52', earShape: 'none', beak: '#f29a2e' },
  koala: { body: '#a7adb8', belly: '#e6e8ed', ear: '#7d8492', earShape: 'round' },
  tiger: { body: '#f08c2a', belly: '#fff0d6', ear: '#c96a14', earShape: 'cone' },
};

const EYE = '#1d1d26';

const GEO = { sphere: new SphereGeometry(1, 20, 14), cone: new ConeGeometry(0.5, 1, 10) } as const;

interface Mats {
  body: MeshStandardMaterial;
  belly: MeshStandardMaterial;
  ear: MeshStandardMaterial;
  eye: MeshStandardMaterial;
  beak: MeshStandardMaterial;
}
type Shared = Mats & typeof GEO;

const EYE_MAT = new MeshStandardMaterial({ color: EYE, roughness: 0.3 });
const matCache = new Map<AnimalId, Mats>();

/** Geometry is module-level and materials are cached per animal, so hopping copies cost nothing extra. */
function sharedFor(id: AnimalId): Shared {
  let mats = matCache.get(id);
  if (!mats) {
    const look = LOOKS[id];
    mats = {
      body: new MeshStandardMaterial({ color: look.body, roughness: 0.7 }),
      belly: new MeshStandardMaterial({ color: look.belly, roughness: 0.8 }),
      ear: new MeshStandardMaterial({ color: look.ear, roughness: 0.7 }),
      eye: EYE_MAT,
      beak: new MeshStandardMaterial({ color: look.beak ?? '#f2b824', roughness: 0.5 }),
    };
    matCache.set(id, mats);
  }
  return { ...GEO, ...mats };
}

function Ears({ shape, s }: { shape: EarShape; s: Shared }) {
  if (shape === 'none') return null;
  return (
    <>
      {[-1, 1].map((side) => {
        const x = side * 0.42;
        switch (shape) {
          case 'cone':
            return <mesh key={side} geometry={s.cone} material={s.ear} position={[x, 0.82, 0]} rotation={[0, 0, -side * 0.25]} scale={[0.55, 0.6, 0.55]} />;
          case 'long':
            return <mesh key={side} geometry={s.sphere} material={s.ear} position={[side * 0.25, 1.15, 0]} scale={[0.17, 0.55, 0.14]} />;
          case 'floppy':
            return <mesh key={side} geometry={s.sphere} material={s.ear} position={[side * 0.68, 0.45, 0]} rotation={[0, 0, side * 0.5]} scale={[0.17, 0.4, 0.2]} />;
          default:
            return <mesh key={side} geometry={s.sphere} material={s.ear} position={[side * 0.55, 0.68, 0]} scale={[0.26, 0.26, 0.2]} />;
        }
      })}
    </>
  );
}

/** A chubby little animal built from primitives. Roughly 1.8 units tall, origin at its feet. */
export function AnimalModel({ id, scale = 1 }: { id: AnimalId; scale?: number }) {
  const look = LOOKS[id];
  const s = sharedFor(id);
  return (
    <group scale={scale}>
      <mesh geometry={s.sphere} material={s.body} position={[0, 0.55, 0]} scale={[0.62, 0.55, 0.55]} />
      <mesh geometry={s.sphere} material={s.belly} position={[0, 0.5, 0.2]} scale={[0.4, 0.4, 0.4]} />
      <group position={[0, 1.15, 0]}>
        <mesh geometry={s.sphere} material={s.body} scale={[0.55, 0.5, 0.5]} />
        <Ears shape={look.earShape} s={s} />
        {[-1, 1].map((side) => (
          <mesh key={side} geometry={s.sphere} material={s.eye} position={[side * 0.2, 0.05, 0.43]} scale={0.07} />
        ))}
        {look.beak ? (
          <mesh geometry={s.cone} material={s.beak} position={[0, -0.08, 0.5]} rotation={[Math.PI / 2, 0, 0]} scale={[0.25, 0.3, 0.25]} />
        ) : (
          <mesh geometry={s.sphere} material={s.eye} position={[0, -0.08, 0.48]} scale={0.06} />
        )}
      </group>
    </group>
  );
}

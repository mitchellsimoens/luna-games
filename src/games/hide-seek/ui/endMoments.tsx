import './end-moments.css';
import { lazy, Suspense, useState, type ReactNode } from 'react';
import { ANIMALS, type Animal } from '../game/animals';

// three.js lives only behind these dynamic imports, so it never reaches the entry chunk.
const Celebration = lazy(() => import('../three/Celebration'));
const UnlockReveal = lazy(() => import('../three/UnlockReveal'));

/** True when 3D motion should be skipped. Without matchMedia (old browsers, jsdom) we play safe and skip. */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export interface WinMomentProps {
  /** Emoji of the animal that was hiding (what the overlay already has). */
  animal: string;
  /** How many animals hop — the puzzle size. */
  count: number;
}

/** 3D celebration above the score summary. Renders nothing under reduced motion or once it has played. */
export function WinMoment({ animal, count }: WinMomentProps) {
  const [done, setDone] = useState(false);
  const id = ANIMALS.find((a) => a.emoji === animal)?.id;
  if (done || !id || prefersReducedMotion()) return null;
  return (
    <Suspense fallback={null}>
      <Celebration animal={id} count={count} onDone={() => setDone(true)} />
    </Suspense>
  );
}

function UnlockMoment({ animals, fallback }: { animals: Animal[]; fallback: ReactNode }) {
  if (prefersReducedMotion()) return <>{fallback}</>;
  return (
    <>
      {animals.map((a) => (
        <Suspense key={a.id} fallback={fallback}>
          <UnlockReveal animal={a.id} onDone={noop} />
        </Suspense>
      ))}
    </>
  );
}

function noop(): void {}

/** Drop-in for EndOverlay's `renderUnlock` seam; `fallback` is the static text version. */
export function renderUnlock(animals: Animal[], fallback: ReactNode): ReactNode {
  return <UnlockMoment animals={animals} fallback={fallback} />;
}

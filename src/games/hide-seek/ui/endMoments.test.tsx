import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const loaded = vi.fn();
vi.mock('../three/Celebration', () => {
  loaded('Celebration');
  return {
    default: ({ animal, count, onDone }: { animal: string; count: number; onDone(): void }) => (
      <button data-testid="celebration" onClick={onDone}>{`${animal}x${count}`}</button>
    ),
  };
});
vi.mock('../three/UnlockReveal', () => {
  loaded('UnlockReveal');
  return { default: ({ animal }: { animal: string }) => <div data-testid="reveal">{animal}</div> };
});

import { EndOverlay } from './EndOverlay';

const base = { outcome: 'won' as const, score: 120, animal: '🐱', newlyUnlocked: [], onNext: vi.fn(), onExit: vi.fn() };

function setMotion(reduce: boolean | 'none') {
  vi.stubGlobal('matchMedia', reduce === 'none' ? undefined : () => ({ matches: reduce }));
}

afterEach(() => {
  vi.unstubAllGlobals();
  loaded.mockClear();
});

describe('end moments', () => {
  it('reduced motion: static summary, three chunk never loaded', async () => {
    setMotion(true);
    render(<EndOverlay {...base} count={5} newlyUnlocked={['dog']} />);
    expect(screen.getByText('120')).toBeInTheDocument();
    expect(screen.getByText(/New animal unlocked: 🐶 Dog!/)).toBeInTheDocument();
    await act(async () => {});
    expect(screen.queryByTestId('celebration')).toBeNull();
    expect(screen.queryByTestId('reveal')).toBeNull();
    expect(loaded).not.toHaveBeenCalled();
  });

  it('missing matchMedia is treated as reduced motion', () => {
    setMotion('none');
    render(<EndOverlay {...base} count={5} />);
    expect(screen.queryByTestId('celebration')).toBeNull();
  });

  it('normal motion: lazy celebration renders for the animal and count, summary stays', async () => {
    setMotion(false);
    render(<EndOverlay {...base} count={5} />);
    expect(await screen.findByTestId('celebration')).toHaveTextContent('catx5');
    expect(screen.getByText('120')).toBeInTheDocument();
  });

  it('celebration is removed when it reports done', async () => {
    setMotion(false);
    render(<EndOverlay {...base} count={4} />);
    const c = await screen.findByTestId('celebration');
    await act(async () => c.click());
    expect(screen.queryByTestId('celebration')).toBeNull();
    expect(screen.getByText('120')).toBeInTheDocument();
  });

  it('no celebration on a loss', async () => {
    setMotion(false);
    render(<EndOverlay {...base} outcome="lost" count={4} />);
    await act(async () => {});
    expect(screen.queryByTestId('celebration')).toBeNull();
  });

  it('normal motion: unlock shows the static line while loading, then the 3D reveal', async () => {
    setMotion(false);
    render(<EndOverlay {...base} count={4} newlyUnlocked={['dog']} />);
    expect(screen.getByText(/New animal unlocked: 🐶 Dog!/)).toBeInTheDocument();
    expect(await screen.findByTestId('reveal')).toHaveTextContent('dog');
    expect(screen.queryByText(/🐶 Dog!/)).toBeNull();
  });
});

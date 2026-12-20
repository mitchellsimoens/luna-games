import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// A rejected dynamic import (offline, stale chunk hash) — and a module that fails to render.
vi.mock('../three/Celebration', () => {
  throw new Error('chunk failed to load');
});
vi.mock('../three/UnlockReveal', () => {
  throw new Error('chunk failed to load');
});

import { EndOverlay } from './EndOverlay';

afterEach(() => vi.unstubAllGlobals());

describe('end moments when 3D fails', () => {
  it('keeps the summary, the static unlock line and both buttons', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <EndOverlay outcome="won" score={77} animal="🐱" animalId="cat" count={4} newlyUnlocked={['dog']} onNext={vi.fn()} onExit={vi.fn()} />,
    );
    await act(async () => {});
    expect(screen.getByText('77')).toBeInTheDocument();
    // After the celebration failed, the reveal is tried and fails too: static line remains.
    expect(await screen.findByText(/New animal unlocked: 🐶 Dog!/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next puzzle' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Back to games' })).toBeInTheDocument();
    spy.mockRestore();
  });
});

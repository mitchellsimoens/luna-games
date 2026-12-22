import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// jsdom has no WebGL: the Canvas is a stub that doesn't render its scene.
vi.mock('@react-three/fiber', () => ({
  Canvas: ({ frameloop }: { frameloop: string }) => <div data-testid="canvas" data-frameloop={frameloop} />,
  useFrame: vi.fn(),
}));

import Celebration, { paletteFromTheme } from './Celebration';
import UnlockReveal from './UnlockReveal';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('Celebration', () => {
  it('calls onDone once after 2.5s and drops to on-demand rendering', () => {
    const onDone = vi.fn();
    render(<Celebration animal="cat" count={5} onDone={onDone} />);
    expect(screen.getByTestId('canvas')).toHaveAttribute('data-frameloop', 'always');
    act(() => { vi.advanceTimersByTime(2499); });
    expect(onDone).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('canvas')).toHaveAttribute('data-frameloop', 'demand');
  });

  it('does not fire onDone after unmount', () => {
    const onDone = vi.fn();
    const { unmount } = render(<Celebration animal="cat" count={3} onDone={onDone} />);
    unmount();
    act(() => { vi.advanceTimersByTime(5000); });
    expect(onDone).not.toHaveBeenCalled();
  });
});

describe('UnlockReveal', () => {
  it('labels the animal in text for screen readers', () => {
    render(<UnlockReveal animal="fox" onDone={vi.fn()} />);
    expect(screen.getByText(/New animal unlocked: Fox!/)).toBeInTheDocument();
    expect(screen.getByTestId('canvas')).toHaveAttribute('data-frameloop', 'always');
  });
});

describe('animal looks', () => {
  it('has a look for exactly the known animals', async () => {
    const { LOOKS } = await import('./animalModels');
    const { ANIMALS } = await import('../../../platform/avatars/animals');
    expect(Object.keys(LOOKS).sort()).toEqual(ANIMALS.map((a) => a.id).sort());
  });
});

describe('confetti palette', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    document.documentElement.removeAttribute('style');
  });

  it('reads the region colours from the themed surface, where the variables live', () => {
    document.body.innerHTML = '<div class="theme-root" data-theme="candy" style="--region-0:#ffd23f;--region-1:#ff5fa2"></div>';
    expect(paletteFromTheme()).toEqual(['#ffd23f', '#ff5fa2']);
  });

  it('falls back to a built-in palette when no theme colours exist', () => {
    expect(paletteFromTheme().length).toBeGreaterThan(0);
  });
});

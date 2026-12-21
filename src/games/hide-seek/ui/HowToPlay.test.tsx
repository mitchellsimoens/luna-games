import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { rippleDelay } from './Board';
import { HowToPlay } from './HowToPlay';
import { isDecember, Mascot } from './Mascot';
import { RulesStrip } from './RuleCards';

describe('RulesStrip', () => {
  it('shows the three rules for the hiding animal, with plurals done right', () => {
    render(<RulesStrip animal="fox" emoji="🦊" />);
    const rules = screen.getByRole('list', { name: 'Rules' });
    expect(rules).toHaveTextContent('1 fox per color');
    expect(rules).toHaveTextContent('1 fox per row & column');
    expect(rules).toHaveTextContent('Foxes never touch');
  });
});

describe('HowToPlay', () => {
  it('explains tap, drag and double-tap, and closes with Got it or Escape', () => {
    const onClose = vi.fn();
    render(<HowToPlay animal="cat" emoji="🐱" onClose={onClose} />);
    const dialog = screen.getByRole('dialog', { name: 'How to play' });
    expect(dialog).toHaveTextContent('Tap the ✕ again to take it away');
    expect(dialog).toHaveTextContent('Double-tap');
    expect(dialog).toHaveTextContent('Wrong: a red ✕, and you lose a ❤️');
    expect(dialog).toHaveTextContent('Two cats never touch, not even at the corners.');
    fireEvent.click(screen.getByRole('button', { name: 'Got it!' }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('Mascot', () => {
  it('wears a Santa hat in December only', () => {
    expect(isDecember(new Date(2026, 11, 1))).toBe(true);
    expect(isDecember(new Date(2027, 0, 1))).toBe(false);
    const { rerender } = render(<Mascot date={new Date(2026, 11, 21)} />);
    expect(screen.getByRole('img', { name: 'A cat in a Santa hat' })).toBeInTheDocument();
    rerender(<Mascot date={new Date(2027, 6, 4)} />);
    expect(screen.getByRole('img', { name: 'A cat' })).toBeInTheDocument();
  });
});

describe('rippleDelay', () => {
  it('starts in the middle and reaches the corners last', () => {
    const n = 6;
    const delays = Array.from({ length: n * n }, (_, i) => rippleDelay(n, i));
    const middle = Math.min(...delays);
    expect(delays[14]).toBe(middle); // (2,2) is one of the four middle tiles
    expect(Math.max(...delays)).toBe(delays[0]);
    expect(delays[0]).toBe(delays[35]);
  });
});

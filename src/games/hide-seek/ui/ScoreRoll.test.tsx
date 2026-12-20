import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ScoreRoll } from './ScoreRoll';

const columns = () => Array.from(document.querySelectorAll<HTMLElement>('[data-digit-column]'));
/** Each column holds 0-9 twice (20 cells), so one digit = 5% of the column. */
const offset = (digit: number) => `translateY(-${digit * 5}%)`;
const rollTarget = (digit: number) => offset(digit + 10);

describe('ScoreRoll', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('renders at least four digit columns, each with the digits 0-9 twice', () => {
    render(<ScoreRoll value={0} lastPoints={null} />);
    expect(columns()).toHaveLength(4);
    for (const col of columns()) {
      expect(col.textContent).toBe('01234567890123456789');
    }
  });

  it('exposes the score to assistive tech instead of the digit strips', () => {
    render(<ScoreRoll value={320} lastPoints={null} />);
    expect(screen.getByRole('img', { name: 'Score 320' })).toBeInTheDocument();
  });

  it('shows a larger score with more columns', () => {
    render(<ScoreRoll value={12345} lastPoints={null} />);
    expect(columns()).toHaveLength(5);
  });

  it('starts settled on the current digits', () => {
    render(<ScoreRoll value={1250} lastPoints={null} />);
    expect(columns().map((c) => c.style.transform)).toEqual([1, 2, 5, 0].map(offset));
  });

  it('rolls only the changed columns to the new digit offset', () => {
    const { rerender } = render(<ScoreRoll value={100} lastPoints={null} />);
    rerender(<ScoreRoll value={150} lastPoints={50} />);
    const [thousands, hundreds, tens, ones] = columns();
    expect(thousands.style.transform).toBe(offset(0));
    expect(hundreds.style.transform).toBe(offset(1));
    expect(tens.style.transform).toBe(rollTarget(5));
    expect(ones.style.transform).toBe(offset(0));
  });

  it('snaps the rolled column back to the plain digit once the roll finishes', () => {
    const { rerender } = render(<ScoreRoll value={0} lastPoints={null} />);
    rerender(<ScoreRoll value={7} lastPoints={7} />);
    expect(columns()[3].style.transform).toBe(rollTarget(7));
    act(() => {
      vi.advanceTimersByTime(1200);
    });
    expect(columns()[3].style.transform).toBe(offset(7));
    expect(columns()[3].style.transition).toBe('none');
  });

  it('floats +N when lastPoints is set and not otherwise', () => {
    const { rerender } = render(<ScoreRoll value={0} lastPoints={null} />);
    expect(screen.queryByText(/^\+/)).not.toBeInTheDocument();
    rerender(<ScoreRoll value={100} lastPoints={100} />);
    expect(screen.getByText('+100')).toBeInTheDocument();
    rerender(<ScoreRoll value={100} lastPoints={null} />);
    expect(screen.queryByText('+100')).not.toBeInTheDocument();
  });

  it('re-triggers the float when the same points are earned twice in a row', () => {
    const { rerender } = render(<ScoreRoll value={100} lastPoints={100} />);
    const first = screen.getByText('+100');
    rerender(<ScoreRoll value={200} lastPoints={100} />);
    expect(screen.getByText('+100')).not.toBe(first);
  });
});

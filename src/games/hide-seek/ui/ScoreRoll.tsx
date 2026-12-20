import { useEffect, useState } from 'react';

const MIN_DIGITS = 4;
/** Each column lists 0-9 twice, so one digit is 1/20 of its height. */
const STEP_PERCENT = 5;
const ROLL_MS = 950;
const STRIP = [...'01234567890123456789'];

export interface ScoreRollProps {
  value: number;
  /** Points just earned; shows a floating +N. */
  lastPoints: number | null;
}

interface ColumnState {
  digit: number;
  rolling: boolean;
}

function DigitColumn({ digit }: { digit: number }) {
  const [shown, setShown] = useState<ColumnState>({ digit, rolling: false });
  // Derive "just changed" during render so the new transform and transition land together.
  if (shown.digit !== digit) setShown({ digit, rolling: true });

  useEffect(() => {
    if (!shown.rolling) return;
    // After the roll, jump (without animating) from the 2nd copy of the digit to the 1st.
    const timer = setTimeout(() => setShown((s) => ({ ...s, rolling: false })), ROLL_MS);
    return () => clearTimeout(timer);
  }, [shown]);

  const position = (shown.rolling ? shown.digit + 10 : shown.digit) * STEP_PERCENT;
  return (
    <span className="score-roll-window" aria-hidden="true">
      <span
        className="score-roll-column"
        data-digit-column
        style={{ transform: `translateY(-${position}%)`, transition: shown.rolling ? undefined : 'none' }}
      >
        {STRIP.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </span>
    </span>
  );
}

export function ScoreRoll({ value, lastPoints }: ScoreRollProps) {
  const score = Math.max(0, Math.round(value));
  const digits = String(score).padStart(MIN_DIGITS, '0');
  return (
    <span className="score-roll" role="img" aria-label={`Score ${score}`}>
      {/* Index from the right so a column keeps its place value when the score grows a digit. */}
      {[...digits].map((d, i) => (
        <DigitColumn key={digits.length - i} digit={Number(d)} />
      ))}
      {lastPoints !== null && (
        <span key={score} className="score-plus" aria-hidden="true">
          +{lastPoints}
        </span>
      )}
    </span>
  );
}

import './rules.css';

/** The game's own little cat. In December it wears a Santa hat. */

export const isDecember = (date: Date): boolean => date.getMonth() === 11;

export interface MascotProps {
  /** Today, injectable for tests. */
  date?: Date;
}

export function Mascot({ date = new Date() }: MascotProps) {
  const festive = isDecember(date);
  return (
    <svg className="mascot" viewBox="0 0 100 100" role="img" aria-label={festive ? 'A cat in a Santa hat' : 'A cat'} data-festive={festive || undefined}>
      {/* ears */}
      <path d="M20 52 L25 14 L48 36 Z" fill="#f2a65a" stroke="#6b4226" strokeWidth="3" strokeLinejoin="round" />
      <path d="M26 42 L28 24 L40 36 Z" fill="#ffb3c1" />
      <path d="M80 52 L75 14 L52 36 Z" fill="#f2a65a" stroke="#6b4226" strokeWidth="3" strokeLinejoin="round" />
      <path d="M74 42 L72 24 L60 36 Z" fill="#ffb3c1" />
      {/* head */}
      <ellipse cx="50" cy="62" rx="35" ry="29" fill="#f2a65a" stroke="#6b4226" strokeWidth="3" />
      <ellipse cx="50" cy="72" rx="20" ry="14" fill="#fff4e6" />
      {/* face */}
      <ellipse cx="37" cy="60" rx="5.5" ry="7" fill="#3a2418" />
      <ellipse cx="63" cy="60" rx="5.5" ry="7" fill="#3a2418" />
      <circle cx="39" cy="57" r="2" fill="#fff" />
      <circle cx="65" cy="57" r="2" fill="#fff" />
      <ellipse cx="27" cy="71" rx="5" ry="3" fill="#ff8fa3" opacity="0.55" />
      <ellipse cx="73" cy="71" rx="5" ry="3" fill="#ff8fa3" opacity="0.55" />
      <path d="M46.5 68 h7 l-3.5 4 z" fill="#ff7a93" stroke="#ff7a93" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M50 72 q-3.5 4.5 -7.5 1.5 M50 72 q3.5 4.5 7.5 1.5" fill="none" stroke="#6b4226" strokeWidth="2" strokeLinecap="round" />
      <path d="M22 66 l-12 -3 M22 71 l-12 1 M78 66 l12 -3 M78 71 l12 1" stroke="#6b4226" strokeWidth="1.6" strokeLinecap="round" />
      {festive && (
        <g className="mascot-hat">
          <path d="M24 40 C32 16 56 2 80 5 C90 6 96 12 95 19 C87 15 80 21 81 36 Z" fill="#e0262d" stroke="#8f1218" strokeWidth="2" strokeLinejoin="round" />
          <rect x="19" y="31" width="67" height="12" rx="6" fill="#fff" stroke="#e6dcd2" strokeWidth="1.5" transform="rotate(-4 52 37)" />
          <circle cx="94" cy="19" r="7" fill="#fff" stroke="#e6dcd2" strokeWidth="1.5" />
        </g>
      )}
    </svg>
  );
}

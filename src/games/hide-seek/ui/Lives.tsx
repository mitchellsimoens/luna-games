import { useState } from 'react';

export interface LivesProps {
  lives: number;
  max: number;
}

/** Hearts for each life. Hearts lost during this session animate; ones already gone on load just sit grey. */
export function Lives({ lives, max }: LivesProps) {
  const [livesAtMount] = useState(lives);
  return (
    <div className="lives" role="img" aria-label={`${lives} of ${max} hearts left`}>
      {Array.from({ length: max }, (_, i) => {
        const lost = i >= lives;
        const animated = lost && i < livesAtMount;
        return (
          <span
            key={i}
            className="heart"
            data-state={lost ? (animated ? 'losing' : 'gone') : 'full'}
            aria-hidden="true"
          >
            ❤️
          </span>
        );
      })}
    </div>
  );
}

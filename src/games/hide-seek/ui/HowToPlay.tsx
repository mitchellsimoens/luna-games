import { useEffect, useRef } from 'react';
import { plural } from '../engine/logic/explain';
import { Dialog } from '../../../platform/ui/Dialog';
import { RULES, RuleDiagram } from './RuleCards';

export interface HowToPlayProps {
  /** e.g. "cat" */
  animal: string;
  emoji: string;
  onClose(): void;
}

interface Control {
  icon: string;
  label: string;
  text: string;
}

const controls = (a: string): Control[] => [
  { icon: '👆', label: 'Tap', text: `Put a ✕ where you’re sure there’s no ${a}. Tap the ✕ again to take it away.` },
  { icon: '👉', label: 'Drag', text: 'Slide your finger to ✕ lots of squares at once. Start on a ✕ to wipe them away instead.' },
  {
    icon: '👆👆',
    label: 'Double-tap',
    text: `Where you think a ${a} is hiding. Right: it pops out! Wrong: a red ✕, and you lose a ❤️.`,
  },
];

const extras = (a: string): Control[] => [
  { icon: '🔒', label: 'Stays put', text: `Red ✕’s and ${plural(a)} you find can’t be changed.` },
  { icon: '❤️', label: 'Hearts', text: 'Run out of hearts and you get a brand-new puzzle to try.' },
  { icon: '⭐', label: 'Points', text: `A ${a} you worked out with ✕’s scores more than a lucky guess.` },
  { icon: '💡', label: 'Stuck?', text: 'Hint shows the next step. Undo takes back ✕’s. Erase clears every ✕.' },
];

function ControlList({ items }: { items: Control[] }) {
  return (
    <ul className="howto-list">
      {items.map((c) => (
        <li key={c.label}>
          <span className="howto-icon" aria-hidden="true">
            {c.icon}
          </span>
          <span>
            <strong>{c.label}</strong> {c.text}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Rules and controls, in kid-sized sentences. */
export function HowToPlay({ animal, emoji, onClose }: HowToPlayProps) {
  // Focus "Got it!" without scrolling the long card to the bottom.
  const okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => okRef.current?.focus({ preventScroll: true }), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <Dialog title="How to play" emoji={emoji} className="howto">
      <p>{`Find every hiding ${animal}!`}</p>
      <h3>The rules</h3>
      <ul className="howto-rules">
        {RULES.map((r) => (
          <li key={r.id}>
            <RuleDiagram board={r.board} emoji={emoji} />
            <span>{r.long(animal)}</span>
          </li>
        ))}
      </ul>
      <h3>How to play</h3>
      <ControlList items={controls(animal)} />
      <ControlList items={extras(animal)} />
      <div className="dialog-actions">
        <button ref={okRef} type="button" className="btn btn-primary" onClick={onClose}>
          Got it!
        </button>
      </div>
    </Dialog>
  );
}

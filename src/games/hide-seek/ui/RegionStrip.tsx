import { isAnimalMark, type CellMark } from '../game/marks';

export interface RegionStripProps {
  n: number;
  regions: number[];
  marks: CellMark[];
  animal: string;
  regionName(id: number): string;
}

/** One dot per color region; it lights up with the animal once that region's animal is found. */
export function RegionStrip({ n, regions, marks, animal, regionName }: RegionStripProps) {
  const done = new Set<number>();
  marks.forEach((m, i) => {
    if (isAnimalMark(m)) done.add(regions[i]);
  });
  return (
    <ol className="region-strip" aria-label="Colors found">
      {Array.from({ length: n }, (_, id) => {
        const found = done.has(id);
        return (
          <li
            key={id}
            className="region-dot"
            data-region={id}
            data-done={found || undefined}
            aria-label={`${regionName(id)}, ${found ? 'found' : 'not found yet'}`}
          >
            {found && <span aria-hidden="true">{animal}</span>}
          </li>
        );
      })}
    </ol>
  );
}

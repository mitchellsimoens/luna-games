import { facilitiesIn, inPlan } from '../content/plans'
import type { Pack } from '../content/schema'
import { toWorld } from '../content/sections'

const TILES: Record<string, string> = { '#': 'biz-pick-wall', '.': 'biz-pick-floor', ':': 'biz-pick-hall' }

/** A little map of one plan, seen from above. `pack` is the pack as written. */
export function PlanPicture({ pack, sectionId, index }: { pack: Pack; sectionId: string; index: number }) {
  const written = pack.map.sections.find((s) => s.id === sectionId)!
  const ids = facilitiesIn(pack, written).map((f) => f.id)
  const laid = inPlan(pack, sectionId, index)
  const section = laid.map.sections.find((s) => s.id === sectionId)!
  const { at, rows } = section
  const width = Math.max(...rows.map((r) => r.length))
  const stops = laid.map.lifts.flatMap((l) => l.stops.filter((s) => s.section === sectionId))
  const local = (t: { x: number; y: number }) => ({ x: t.x - at.x, y: t.y - at.y })
  return (
    <svg className="biz-pick-plan" viewBox={`0 0 ${width} ${rows.length}`} aria-hidden="true">
      {rows.flatMap((row, y) =>
        [...row].map((char, x) =>
          // A hair over one tile, so that no seams show.
          char === ' ' ? null : <rect key={`${x},${y}`} className={TILES[char]} x={x} y={y} width="1.03" height="1.03" />,
        ),
      )}
      {section.decor.map((d) => {
        const { x, y } = local(toWorld(section, d.at))
        return <rect key={`d${x},${y}`} className="biz-pick-decor" x={x + 0.15} y={y + 0.15} width={d.size.w - 0.3} height={d.size.h - 0.3} rx="0.3" />
      })}
      {stops.map(({ tile }) => {
        const { x, y } = local(tile)
        return <text key={`l${x},${y}`} x={x + 0.5} y={y + 0.5} fontSize="0.9" textAnchor="middle" dominantBaseline="central">🛗</text>
      })}
      {laid.facilities.filter((f) => ids.includes(f.id)).map((f) => {
        const { x, y } = local(f.at)
        return (
          <g key={f.id}>
            {f.slots.map((s) => (
              <circle key={`${s.x},${s.y}`} className="biz-pick-seat" cx={local(s).x + 0.5} cy={local(s).y + 0.5} r="0.25" />
            ))}
            <rect className="biz-pick-thing" x={x + 0.05} y={y + 0.05} width={f.size.w - 0.1} height={f.size.h - 0.1} rx="0.25" />
            <text x={x + f.size.w / 2} y={y + f.size.h / 2} fontSize="0.65" textAnchor="middle" dominantBaseline="central">{f.icon}</text>
          </g>
        )
      })}
    </svg>
  )
}

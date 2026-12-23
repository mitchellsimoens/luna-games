import { movedBy } from '../content/layouts'
import type { DecorSpot, Pack } from '../content/schema'

/** A little map of one layout: the floor, the furniture, and where people stand. */
export function DecorPlan({ pack, spot, layout }: { pack: Pack; spot: DecorSpot; layout: number }) {
  const { x, y, w, h } = spot.area
  const mine = movedBy(pack.facilities, spot, layout).filter((f) => spot.facilities.includes(f.id))
  return (
    <svg className="biz-plan" viewBox={`${x - 0.15} ${y - 0.15} ${w + 0.3} ${h + 0.3}`} aria-hidden="true">
      <rect className="biz-plan-floor" x={x} y={y} width={w} height={h} rx="0.2" />
      {mine.map((f) => (
        <g key={f.id}>
          <rect className="biz-plan-thing" x={f.at.x + 0.08} y={f.at.y + 0.08} width={f.size.w - 0.16} height={f.size.h - 0.16} rx="0.18" />
          <text x={f.at.x + f.size.w / 2} y={f.at.y + f.size.h / 2} fontSize="0.6" textAnchor="middle" dominantBaseline="central">{f.icon}</text>
          {f.slots.map((s) => (
            <circle key={`${s.x},${s.y}`} className="biz-plan-seat" cx={s.x + 0.5} cy={s.y + 0.5} r="0.2" />
          ))}
        </g>
      ))}
    </svg>
  )
}

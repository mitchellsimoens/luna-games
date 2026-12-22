import { useState } from 'react'
import type { World } from '../core/types'
import type { GameController } from './controller'

/** Developer panel: `npm run dev`, then open a game with `?debug` in the address. */
export default function DebugPanel({ controller, world }: { controller: GameController; world: World }) {
  const [speed, setSpeed] = useState(1)
  const { hash, calls, triangles, events } = controller.debug()
  return (
    <aside className="biz-debug">
      <button
        type="button"
        onClick={() => {
          const next = speed === 1 ? 10 : 1
          controller.setSpeed(next)
          setSpeed(next)
        }}
      >
        {speed}× speed
      </button>
      <pre>
        {`tick ${world.tick}  seed ${world.seed}  hash ${hash}\n`}
        {`draw calls ${calls}  triangles ${triangles}  actors ${world.actors.length}\n`}
        {world.tasks.map((t) => `${t.id} ${t.defId}@${t.facilityId} ${t.ownerId ?? '-'} ${t.active ? t.progress : ''}\n`)}
        {world.facilities.filter((f) => f.unlocked).map((f) => `${f.id} [${f.slots}] ${JSON.stringify(f.stock)}\n`)}
        {events.map((e) => `${JSON.stringify(e).slice(0, 60)}\n`)}
      </pre>
    </aside>
  )
}

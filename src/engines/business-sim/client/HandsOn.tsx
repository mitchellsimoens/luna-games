import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react'
import type { Pack, TaskDef } from '../content/schema'
import type { Command, Task, World } from '../core/types'
import { wantsOf } from '../core/wants'
import { taskDef } from '../systems/context'
import type { CloseUpProps, CloseUps } from './closeUp'
import { closeUpJob, handsOnJob, offeredJob } from './handsOnJobs'
import { taskTitle } from './words'
import './hands-on.css'

interface HandsOnProps {
  world: World
  pack: Pack
  closeUps?: CloseUps
  send(command: Command): void
  /** Play is on, with nothing over it. */
  ready: boolean
  /** Something covers the whole screen, the close-up included. */
  blocked: boolean
}

/** Jobs only the player does: the button that starts one, and the close-up or wait that finishes it. */
export function HandsOn({ world, pack, closeUps, send, ready, blocked }: HandsOnProps) {
  const mine = handsOnJob(world, pack)
  const shown = closeUpJob(world, pack, closeUps)
  const offered = ready ? offeredJob(world, pack) : null
  const end = useEnding(mine?.id ?? null, send)
  const start = useCallback((taskId: string) => send({ type: 'goToTask', taskId }), [send])
  useStartKeys(offered?.id ?? null, start)

  // With no close-up there is nothing to do but wait for the job's time to pass.
  const waiting = mine?.active && !closeUps?.[mine.defId] ? mine : null
  const due = !!waiting && waiting.progress >= taskDef(pack, waiting.defId).ticks * 100
  useEffect(() => {
    if (due) end('finishTask')
  }, [due, end])

  if (shown) {
    const Component = closeUps![shown.defId]
    return <CloseUpLayer key={shown.id} world={world} pack={pack} task={shown} Component={Component} blocked={blocked} end={end} />
  }
  if (offered) return <JobButton def={taskDef(pack, offered.defId)} onClick={() => start(offered.id)} />
  if (waiting && ready) return <JobButton def={taskDef(pack, waiting.defId)} progress={waiting.progress} />
  return null
}

type End = (type: 'finishTask' | 'putDown') => void

/** Ends the job once. A slow frame still shows it for a while after the word has been sent. */
function useEnding(taskId: string | null, send: (command: Command) => void): End {
  const sent = useRef<string | null>(null)
  useEffect(() => {
    if (!taskId) sent.current = null
  }, [taskId])
  return useCallback(
    (type) => {
      if (!taskId || sent.current === taskId) return
      sent.current = taskId
      send(type === 'finishTask' ? { type, taskId } : { type })
    },
    [taskId, send],
  )
}

/** Enter or E starts the offered job, as long as they are not meant for something else. */
function useStartKeys(taskId: string | null, start: (taskId: string) => void): void {
  useEffect(() => {
    if (!taskId) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== 'Enter' && e.code !== 'KeyE') || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      if (document.activeElement && document.activeElement !== document.body) return
      e.preventDefault()
      start(taskId)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [taskId, start])
}

function JobButton({ def, progress, onClick }: { def: TaskDef; progress?: number; onClick?(): void }) {
  return (
    <div className="biz-hands">
      <button type="button" className="biz-hands-button" aria-label={def.label} disabled={!onClick} onClick={onClick}>
        <span aria-hidden="true">{def.icon}</span>
        {def.label}
        {progress !== undefined && <progress max={def.ticks * 100} value={progress} aria-hidden="true" />}
      </button>
    </div>
  )
}

interface LayerProps {
  world: World
  pack: Pack
  task: Task
  Component: ComponentType<CloseUpProps>
  blocked: boolean
  end: End
}

function CloseUpLayer({ world, pack, task, Component, blocked, end }: LayerProps) {
  const root = useRef<HTMLDivElement>(null)
  // Read while drawing: by the time effects run, what was focused may be switched off.
  const [before] = useState(() => document.activeElement)
  // An order does not change, and the close-up should not be told it has.
  const [wants] = useState(() => wantsOf(world, task.visitId))
  const done = useCallback(() => end('finishTask'), [end])
  const later = useCallback(() => end('putDown'), [end])

  useEffect(() => {
    if (!root.current?.contains(document.activeElement)) root.current?.focus()
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus()
    }
  }, [before])
  useEffect(() => {
    // On the window, so it still works when the focused button has just gone away.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !blocked) later()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [later, blocked])

  return (
    <div ref={root} className="biz-closeup" role="dialog" aria-modal="true" aria-label={taskTitle(task, pack)} tabIndex={-1} inert={blocked}>
      <Component wants={wants} items={pack.items} onDone={done} onLater={later} />
    </div>
  )
}

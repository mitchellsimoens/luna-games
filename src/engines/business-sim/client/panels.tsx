import { useEffect, useId, useRef, useState } from 'react'
import type { Pack } from '../content/schema'
import { TICKS_PER_SECOND, type World } from '../core/types'
import { player } from '../systems/context'
import { quote, upgradeGroup, type Quote } from '../systems/economy'
import { SaveError } from '../systems/sim'
import { blockedFor } from '../systems/tasks'
import type { GameController } from './controller'
import { exportText, importText } from './saveSession'
import { whereText } from './Lifts'
import { hasChoice, PickStep } from './PickStep'
import { blockText, lockedText, ownerText, taskTitle } from './words'

interface PanelBodyProps {
  world: World
  pack: Pack
}

export function JobsPanel({ world, pack, onGo }: PanelBodyProps & { onGo(taskId: string): void }) {
  const me = player(world)
  const priority = (defId: string) => pack.tasks.find((t) => t.id === defId)?.priority ?? 0
  const tasks = [...world.tasks].sort((a, b) => priority(b.defId) - priority(a.defId) || a.createdTick - b.createdTick)
  if (tasks.length === 0) return <p className="biz-empty">All caught up! New jobs show up here.</p>
  return (
    <ul className="biz-list">
      {tasks.map((t) => {
        const owner = ownerText(t, world, pack)
        const blocked = owner ? null : blockedFor(world, pack, t, me)
        const title = taskTitle(t, pack)
        return (
          <li key={t.id} className="biz-row">
            <span className="biz-row-icon" aria-hidden="true">{pack.tasks.find((d) => d.id === t.defId)?.icon}</span>
            <span className="biz-row-text">
              <strong>{title}</strong>
              <small>{owner ?? (blocked ? blockText(blocked, t, pack) : 'Ready to do')}{whereText(pack, t.facilityId)}</small>
            </span>
            <button
              type="button"
              className="biz-button"
              disabled={t.active || t.ownerId === me.id || blocked !== null}
              aria-label={`Go: ${title}`}
              onClick={() => onGo(t.id)}
            >
              Go
            </button>
          </li>
        )
      })}
    </ul>
  )
}

interface UpgradesProps extends PanelBodyProps {
  onBuy(id: string, level: number, choice?: { plan?: number; set?: number }): void
}

/** A quiet upgrade waits out of sight until it is next, so that a long chain is one row. */
const listed = ({ upgrade, problem, missingUpgrades }: Quote): boolean =>
  !upgrade.quiet || (problem !== 'alreadyBought' && missingUpgrades.length === 0)

export function UpgradesPanel({ world, pack, onBuy }: UpgradesProps) {
  const id = useId()
  /** The upgrade whose shape and style are being picked, and the one to return to afterwards. */
  const [picking, setPicking] = useState<string | null>(null)
  const [last, setLast] = useState<string | null>(null)
  const quotes = pack.upgrades.map((u) => quote(world, pack, u.id)!).filter(listed)
  const order = { null: 0, tooExpensive: 0, locked: 1, alreadyBought: 2 }
  quotes.sort((a, b) => order[a.problem ?? 'null'] - order[b.problem ?? 'null'])
  const build = quotes.filter((q) => upgradeGroup(pack, q.upgrade) === 'build')
  const other = quotes.filter((q) => upgradeGroup(pack, q.upgrade) === 'other')
  const picked = quotes.find((q) => q.upgrade.id === picking && q.problem === null)
  if (picked) {
    const leave = () => {
      setLast(picked.upgrade.id)
      setPicking(null)
    }
    const buy = (choice: { plan?: number; set?: number }) => {
      onBuy(picked.upgrade.id, picked.level, choice)
      leave()
    }
    return <PickStep pack={pack} quote={picked} onBack={leave} onBuy={buy} />
  }
  const start = (upgradeId: string, level: number) => {
    const q = quotes.find((x) => x.upgrade.id === upgradeId)!
    if (hasChoice(pack, q)) setPicking(upgradeId)
    else onBuy(upgradeId, level)
  }
  const rows = (group: Quote[]) =>
    group.map((q) => <UpgradeRow key={q.upgrade.id} q={q} world={world} pack={pack} onBuy={start} focused={last === q.upgrade.id} />)
  return (
    <>
      <p className="biz-balance">
        You have <strong>{pack.currency.icon} {world.wallet}</strong> {pack.currency.label}
      </p>
      {build.length === 0 ? (
        <ul className="biz-list">{rows(other)}</ul>
      ) : (
        <>
          <h3 id={`${id}-build`} className="biz-group">Build</h3>
          <ul className="biz-list" aria-labelledby={`${id}-build`}>{rows(build)}</ul>
          {other.length > 0 && (
            <>
              <h3 id={`${id}-more`} className="biz-group">More upgrades</h3>
              <ul className="biz-list" aria-labelledby={`${id}-more`}>{rows(other)}</ul>
            </>
          )}
        </>
      )}
    </>
  )
}

function UpgradeRow({ q, world, pack, onBuy, focused }: UpgradesProps & { q: Quote; focused: boolean }) {
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (focused) button.current?.focus()
  }, [focused])
  const done = q.problem === 'alreadyBought'
  const short = q.cost !== null && q.problem === 'tooExpensive' ? q.cost - world.wallet : 0
  return (
    <li className="biz-row" data-state={q.problem ?? 'ready'}>
      <span className="biz-row-icon" aria-hidden="true">{q.upgrade.icon}</span>
      <span className="biz-row-text">
        <strong>
          {q.upgrade.label}
          {q.maxLevel > 1 && <span className="biz-level"> level {q.level} of {q.maxLevel}</span>}
        </strong>
        <small>{q.upgrade.description}</small>
        {q.problem === 'locked' && <small className="biz-why">🔒 {lockedText(q, pack)}</small>}
        {short > 0 && <small className="biz-why">{short} more {pack.currency.label} needed</small>}
      </span>
      {done ? (
        <span className="biz-owned">✓ Yours</span>
      ) : (
        <button
          ref={button}
          type="button"
          className="biz-button"
          disabled={q.problem !== null}
          aria-label={`Buy ${q.upgrade.label} for ${q.cost} ${pack.currency.label}`}
          onClick={() => onBuy(q.upgrade.id, q.level)}
        >
          <span aria-hidden="true">{pack.currency.icon}</span> {q.cost}
        </button>
      )}
    </li>
  )
}

export function TeamPanel({ world, pack }: PanelBodyProps) {
  const workers = world.actors.filter((a) => a.kind === 'worker')
  const waiting = Object.values(world.queues).reduce((n, q) => n + q.length, 0)
  const undone = world.tasks.filter((t) => !t.ownerId).length
  const recent = world.ledger
    .filter((e) => e.amount > 0 && /^(pay:|bank)/.test(e.id) && e.tick > world.tick - 60 * TICKS_PER_SECOND)
    .reduce((n, e) => n + e.amount, 0)
  return (
    <>
      <dl className="biz-stats">
        <div><dt>In line</dt><dd>{waiting}</dd></div>
        <div><dt>Jobs waiting</dt><dd>{undone}</dd></div>
        <div><dt>Earned last minute</dt><dd>{recent}</dd></div>
        <div><dt>Happy {pack.words.customers}</dt><dd>{world.counters['visits.happy'] ?? 0}</dd></div>
        <div><dt>Gave up waiting</dt><dd>{world.counters['visits.lost'] ?? 0}</dd></div>
      </dl>
      {workers.length === 0 ? (
        <p className="biz-empty">It’s just you for now. You can hire helpers in Upgrades.</p>
      ) : (
        <ul className="biz-list">
          {workers.map((w) => {
            const role = pack.roles.find((r) => r.id === w.role)
            const task = world.tasks.find((t) => t.id === w.taskId)
            return (
              <li key={w.id} className="biz-row">
                <span className="biz-row-icon" aria-hidden="true">{role?.icon}</span>
                <span className="biz-row-text">
                  <strong>{role?.label}</strong>
                  <small>{task ? taskTitle(task, pack) : 'Waiting for a job'}</small>
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

interface PausePanelProps extends PanelBodyProps {
  controller: GameController
  onExit(): void
  onClose(): void
}

type Question = { text: string; yes: string; act(): void }

export function PausePanel({ world, pack, controller, onExit, onClose }: PausePanelProps) {
  const file = useRef<HTMLInputElement>(null)
  const [question, setQuestion] = useState<Question | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportText(controller.current())], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${pack.id}-save.json`
    a.click()
    URL.revokeObjectURL(url)
  }
  const replace = (next: World | null) => () => {
    controller.replaceWorld(next)
    onClose()
  }
  const read = async (picked: File | undefined) => {
    setProblem(null)
    if (!picked) return
    try {
      const next = importText(await picked.text(), pack)
      setQuestion({ text: 'Use this file? It replaces the game you are playing now.', yes: 'Use the file', act: replace(next) })
    } catch (err) {
      if (!(err instanceof SaveError)) throw err
      setProblem(`That file can’t be used: ${err.problems[0]}.`)
    }
  }

  if (question)
    return (
      <div className="biz-menu" role="alert">
        <p>{question.text}</p>
        <button type="button" className="biz-button biz-wide" onClick={question.act}>{question.yes}</button>
        <button type="button" className="biz-button biz-wide biz-quiet" onClick={() => setQuestion(null)}>Keep my game</button>
      </div>
    )
  return (
    <div className="biz-menu">
      <button type="button" className="biz-button biz-wide" onClick={onClose}>▶ Keep playing</button>
      <button type="button" className="biz-button biz-wide biz-quiet" onClick={onExit}>Back to games</button>
      <label className="biz-switch">
        <input
          type="checkbox"
          checked={!world.tipsHidden}
          onChange={(e) => controller.apply({ type: 'setTips', hidden: !e.target.checked })}
        />
        Show tips
      </label>
      <details>
        <summary>Save files</summary>
        <p>Your game saves by itself on this device. A file is a spare copy.</p>
        <button type="button" className="biz-button biz-wide biz-quiet" onClick={download}>Save a copy to a file</button>
        <button type="button" className="biz-button biz-wide biz-quiet" onClick={() => file.current?.click()}>Open a save file</button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          className="biz-file"
          aria-label="Save file"
          tabIndex={-1}
          onChange={(e) => {
            void read(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <button
          type="button"
          className="biz-button biz-wide biz-quiet"
          onClick={() => setQuestion({ text: `Start ${pack.title} again from the beginning?`, yes: 'Start over', act: replace(null) })}
        >
          Start over
        </button>
      </details>
      {problem && <p className="biz-why" role="alert">{problem}</p>}
    </div>
  )
}

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { TARGETS, canScore, cellStatus, isValidThrow, rowStatus, type Multiplier, type Target } from '../engine/engine'
import { addThrow, redo, replay, undo, type Game } from '../engine/game'
import { describe, targetName } from '../engine/describe'
import { rematch, setGame, startGame } from '../store/appState'
import { getData, update, useData } from '../store/useStore'
import { feedback } from './feedback'
import { UndoIcon } from './icons'
import { Marks } from './Marks'
import { History, RulesText, SettingsList, Records, modeLabel } from './panels'
import { Confirm, Sheet } from './Sheet'
import { Victory } from './Victory'

type Column = number | 'target'
const LAYOUT: Record<number, Column[]> = {
  2: [0, 'target', 1],
  3: ['target', 0, 1, 2],
  4: [0, 1, 'target', 2, 3],
}
const MENU = { history: 'Score history', rules: 'Rules', settings: 'Settings', records: 'Records' } as const
type Panel = 'menu' | keyof typeof MENU

interface Floater {
  id: number
  at: string
  text: string
}

const edit = (fn: (g: Game) => Game) => update((d) => (d.game ? setGame(d, fn(d.game)) : d))

export function Board({ game }: { game: Game }) {
  const { prefs, records } = useData()
  const { board, log, winner } = replay(game)
  const n = game.players.length
  const columns = LAYOUT[n]

  // A ref as well as state, so a second tap can never re-use a spent multiplier.
  const armedRef = useRef<Multiplier>(1)
  const [armed, setArmedState] = useState<Multiplier>(1)
  const setArmed = (m: Multiplier) => {
    armedRef.current = m
    setArmedState(m)
  }
  const [floaters, setFloaters] = useState<Floater[]>([])
  const [notice, setNotice] = useState<{ id: number; text: string } | null>(null)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [confirm, setConfirm] = useState<'new' | 'restart' | null>(null)
  const [dismissed, setDismissed] = useState('')
  const counter = useRef(0)
  const victoryKey = `${game.id}:${game.ops.length}`
  const showVictory = winner !== null && dismissed !== victoryKey && !panel && !confirm

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(null), 1800)
    return () => clearTimeout(t)
  }, [notice])

  const say = (text: string) => setNotice({ id: ++counter.current, text })

  const float = (items: Omit<Floater, 'id'>[]) => {
    const added = items.map((f) => ({ ...f, id: ++counter.current }))
    setFloaters((all) => [...all, ...added])
    setTimeout(() => setFloaters((all) => all.filter((f) => !added.includes(f))), 900)
  }

  function tap(player: number, target: Target, el: HTMLElement) {
    const current = getData().game
    if (!current) return
    const marks = armedRef.current
    const deny = (why: string) => {
      say(why)
      feedback(prefs, 'deny')
      el.animate?.(
        [{ translate: '0' }, { translate: '-5px' }, { translate: '5px' }, { translate: '-3px' }, { translate: '0' }],
        { duration: 220 },
      )
    }
    if (replay(current).winner !== null) return deny('Game over. Undo to keep playing.')
    if (!isValidThrow(target, marks)) return deny('There’s no treble bull')
    const next = addThrow(current, player, target, marks)
    if (!next) return deny(`No points left on ${targetName(target)} for ${current.players[player].name}`)

    edit(() => next)
    setArmed(1)
    setNotice(null)
    const after = replay(next)
    const { result } = after.log.at(-1)!
    const points = result.awards.reduce((a, b) => a + b, 0)
    float(
      result.awards.flatMap((a, p) =>
        a ? [{ at: `score-${p}`, text: `+${a}` }, ...(p === player ? [{ at: `cell-${p}-${target}`, text: `+${a}` }] : [])] : [],
      ),
    )
    feedback(prefs, after.winner !== null ? 'win' : result.closed ? 'close' : points ? 'score' : 'mark')
  }

  function step(direction: 'undo' | 'redo') {
    const current = getData().game
    if (!current) return
    const next = direction === 'undo' ? undo(current) : redo(current)
    if (next === current) return
    setArmed(1)
    setFloaters([])
    // Name the entry that was just taken back or restored.
    const [longer, shorter] = direction === 'undo' ? [current, next] : [next, current]
    const ids = new Set(replay(shorter).log.map((e) => e.op.id))
    const entry = replay(longer).log.find((e) => !ids.has(e.op.id))
    edit(() => next)
    const verb = direction === 'undo' ? 'Undid' : 'Redid'
    say(entry ? `${verb} ${describe(longer, entry)}` : `${verb} removal`)
    feedback(prefs, 'mark')
  }

  const newGame = () => update((d) => ({ ...d, game: null }))
  const floatsAt = (at: string) =>
    floaters
      .filter((f) => f.at === at)
      .map((f) => (
        <em key={f.id} className="floater" aria-hidden="true">
          {f.text}
        </em>
      ))

  const last = log.at(-1)

  return (
    <main className={`game p${n}${armed > 1 ? ' armed' : ''}`}>
      <header className="topbar">
        <span>{modeLabel(game.rules, n)}</span>
        <button className="ghost" onClick={() => setPanel('rules')}>
          Rules
        </button>
        <button className="ghost menu-button" aria-label="Menu" onClick={() => setPanel('menu')}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      </header>

      <div
        className="board"
        style={{ gridTemplateColumns: columns.map((c) => (c === 'target' ? 'var(--target-w)' : 'minmax(0, 1fr)')).join(' ') } as CSSProperties}
      >
        {columns.map((c) => {
          if (c === 'target') return <div key="head" className="corner" />
          const player = game.players[c]
          const turn = prefs.turns && game.turn % n === c && winner === null
          return (
            <button
              key={c}
              className={`head c${player.color}${turn ? ' turn' : ''}${winner === c ? ' won' : ''}`}
              data-testid={`head-${c}`}
              aria-label={`${player.name}, ${board.scores[c]} points${turn ? ', throwing' : ''}`}
              onClick={() => prefs.turns && edit((g) => ({ ...g, turn: c }))}
            >
              <span className="name" style={{ '--len': player.name.length } as CSSProperties}>
                {player.name}
              </span>
              <span key={board.scores[c]} className="score" data-testid={`score-${c}`}>
                {board.scores[c]}
              </span>
              {floatsAt(`score-${c}`)}
            </button>
          )
        })}

        {TARGETS.map((target) => {
          const row = rowStatus(game.rules, board, target)
          return columns.map((c) => {
            if (c === 'target')
              return (
                <div key={`t${target}`} className={`target ${row}`} data-testid={`target-${target}`}>
                  <span className={target === 25 ? 'bull' : ''}>{target === 25 ? 'BULL' : target}</span>
                  {row === 'no-points' && <small>no pts</small>}
                </div>
              )
            const player = game.players[c]
            const marks = board.marks[c][TARGETS.indexOf(target)]
            const status = cellStatus(game.rules, board, c, target)
            const turn = prefs.turns && game.turn % n === c && winner === null
            const unavailable = !isValidThrow(target, armed)
            const hint = { open: '', scoring: ', can score', spent: ', no points available', done: ', closed by everyone' }[status]
            return (
              <button
                key={`${c}-${target}`}
                className={`cell ${status}${turn ? ' turn' : ''}${unavailable ? ' unavailable' : ''}`}
                data-testid={`cell-${c}-${target}`}
                aria-label={`${player.name}, ${targetName(target)}: ${marks} marks${hint}`}
                onClick={(e) => tap(c, target, e.currentTarget)}
              >
                <Marks count={marks} />
                {status === 'scoring' && canScore(game.rules, board, c, target) && <b className="plus">+</b>}
                {floatsAt(`cell-${c}-${target}`)}
              </button>
            )
          })
        })}
      </div>

      <div className="status" aria-live="polite">
        {notice ? (
          <span key={notice.id} className="notice">
            {notice.text}
          </span>
        ) : armed > 1 ? (
          <button className="armed-note" onClick={() => setArmed(1)}>
            ×{armed} ready: tap a number <u>Cancel</u>
          </button>
        ) : winner !== null ? (
          <button className="won-note" onClick={() => setDismissed('')}>
            {game.players[winner].name} wins · <u>Results</u>
          </button>
        ) : (
          <button className="last" data-testid="last-action" onClick={() => setPanel('history')}>
            {last ? describe(game, last) : 'Tap a cell to mark it'}
          </button>
        )}
      </div>

      <nav className={prefs.turns ? 'controls with-next' : 'controls'}>
        <button className="undo" disabled={!game.ops.length} onClick={() => step('undo')}>
          <UndoIcon />
          Undo
        </button>
        <button aria-label="Redo" disabled={!game.redo.length} onClick={() => step('redo')}>
          <UndoIcon flip />
        </button>
        {([2, 3] as const).map((m) => (
          <button
            key={m}
            className="mult"
            aria-pressed={armed === m}
            aria-label={m === 2 ? 'Double' : 'Triple'}
            disabled={winner !== null}
            onClick={() => {
              setNotice(null)
              setArmed(armedRef.current === m ? 1 : m)
            }}
          >
            ×{m}
          </button>
        ))}
        {prefs.turns && (
          <button className="next" disabled={winner !== null} onClick={() => edit((g) => ({ ...g, turn: (g.turn + 1) % n }))}>
            Next ›
          </button>
        )}
      </nav>

      {panel === 'menu' && (
        <Sheet title="Menu" onClose={() => setPanel(null)}>
          <div className="menu-list">
            {(Object.keys(MENU) as (keyof typeof MENU)[]).map((key) => (
              <button key={key} onClick={() => setPanel(key)}>
                {MENU[key]}
              </button>
            ))}
            <button
              onClick={() => {
                setPanel(null)
                setConfirm('restart')
              }}
            >
              Restart this game
            </button>
            <button
              onClick={() => {
                setPanel(null)
                if (winner === null && game.ops.length) setConfirm('new')
                else newGame()
              }}
            >
              New game
            </button>
          </div>
        </Sheet>
      )}
      {panel && panel !== 'menu' && (
        <Sheet title={MENU[panel]} onClose={() => setPanel(null)}>
          {panel === 'history' && <History game={game} />}
          {panel === 'rules' && <RulesText rules={game.rules} players={n} />}
          {panel === 'settings' && <SettingsList />}
          {panel === 'records' && <Records />}
        </Sheet>
      )}

      {confirm && (
        <Confirm
          title={confirm === 'new' ? 'Abandon this game?' : 'Restart this game?'}
          body="The current scores will be lost."
          yes={confirm === 'new' ? 'Abandon' : 'Restart'}
          onNo={() => setConfirm(null)}
          onYes={() => {
            setConfirm(null)
            setArmed(1)
            if (confirm === 'new') return newGame()
            // Restart keeps the same order; a finished game stays in the records.
            update((d) => startGame({ ...d, setup: { ...d.setup, rules: game.rules, count: n as 2 | 3 | 4, players: [...game.players, ...d.setup.players.slice(n)] } }))
          }}
        />
      )}

      {showVictory && (
        <Victory
          game={game}
          records={records}
          onView={() => setDismissed(victoryKey)}
          onUndo={() => step('undo')}
          onRematch={() => {
            setArmed(1)
            update((d) => rematch(d))
          }}
          onNew={newGame}
        />
      )}
    </main>
  )
}

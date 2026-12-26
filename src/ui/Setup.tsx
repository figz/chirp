import { useState } from 'react'
import type { Mode, StopRule } from '../engine/engine'
import type { Player } from '../engine/game'
import { COLOR_COUNT, MAX_NAME, startGame, type Setup as SetupData } from '../store/appState'
import { update, useData } from '../store/useStore'
import { Records, SettingsList, rulesSummary } from './panels'
import { Sheet } from './Sheet'

const change = (patch: (s: SetupData) => Partial<SetupData>) =>
  update((d) => ({ ...d, setup: { ...d.setup, ...patch(d.setup) } }))

const editPlayer = (i: number, patch: Partial<Player>) =>
  change((s) => ({ players: s.players.map((p, j) => (j === i ? { ...p, ...patch } : p)) }))

const swap = (a: number, b: number) =>
  change((s) => {
    const players = s.players.slice()
    ;[players[a], players[b]] = [players[b], players[a]]
    return { players }
  })

const shuffle = () =>
  change((s) => {
    const playing = s.players.slice(0, s.count)
    const before = playing.map((p) => p.color).join()
    // Reshuffle until the order actually changes, so the tap always visibly does something.
    do {
      for (let i = playing.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[playing[i], playing[j]] = [playing[j], playing[i]]
      }
    } while (playing.map((p) => p.color).join() === before && new Set(playing.map((p) => p.color)).size > 1)
    return { players: [...playing, ...s.players.slice(s.count)] }
  })

const MODES: [Mode, string][] = [
  ['standard', 'Standard'],
  ['cutthroat', 'Cutthroat'],
]
const STOPS: [StopRule, string][] = [
  ['all', 'Everyone closes the number'],
  ['second', 'A second player closes the number'],
]
const ORDINAL = ['1st', '2nd', '3rd', '4th']

export function Setup() {
  const { setup } = useData()
  const [sheet, setSheet] = useState<'settings' | 'records' | null>(null)
  const { count, rules } = setup

  return (
    <main className="setup">
      <div className="setup-scroll">
        <header className="brand">
          <h1>Cricket</h1>
          <button className="ghost" onClick={() => setSheet('records')}>
            Records
          </button>
          <button className="ghost" onClick={() => setSheet('settings')}>
            Settings
          </button>
        </header>

        <fieldset>
          <legend>Players</legend>
          <div className="segmented">
            {([2, 3, 4] as const).map((n) => (
              <button key={n} aria-pressed={count === n} onClick={() => change(() => ({ count: n }))}>
                {n}
              </button>
            ))}
          </div>
          <ol className="players">
            {setup.players.slice(0, count).map((p, i) => (
              <li key={i} className={`c${p.color}`}>
                <button
                  className="swatch"
                  aria-label={`Change colour for player ${i + 1}`}
                  onClick={() => editPlayer(i, { color: (p.color + 1) % COLOR_COUNT })}
                >
                  <span />
                </button>
                <input
                  value={p.name}
                  placeholder={`Player ${i + 1}`}
                  maxLength={MAX_NAME}
                  aria-label={`Name of player throwing ${ORDINAL[i]}`}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="words"
                  enterKeyHint="done"
                  onChange={(e) => editPlayer(i, { name: e.target.value })}
                  onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                />
                <button className="move" aria-label={`Move player ${i + 1} earlier`} disabled={i === 0} onClick={() => swap(i, i - 1)}>
                  ↑
                </button>
                <button className="move" aria-label={`Move player ${i + 1} later`} disabled={i === count - 1} onClick={() => swap(i, i + 1)}>
                  ↓
                </button>
              </li>
            ))}
          </ol>
          <div className="order-row">
            <small>Listed in throwing order</small>
            <button className="ghost" onClick={shuffle}>
              Shuffle order
            </button>
          </div>
        </fieldset>

        <fieldset>
          <legend>Game</legend>
          <div className="segmented">
            {MODES.map(([mode, label]) => (
              <button key={mode} aria-pressed={rules.mode === mode} onClick={() => change((s) => ({ rules: { ...s.rules, mode } }))}>
                {label}
              </button>
            ))}
          </div>
          {rules.mode === 'standard' && count > 2 && (
            <div className="choices" role="radiogroup" aria-label="Scoring stops when">
              <span>Scoring stops when…</span>
              {STOPS.map(([stopRule, label]) => (
                <button
                  key={stopRule}
                  role="radio"
                  aria-checked={rules.stopRule === stopRule}
                  onClick={() => change((s) => ({ rules: { ...s.rules, stopRule } }))}
                >
                  <i />
                  {label}
                </button>
              ))}
            </div>
          )}
          <p className="explain">{rulesSummary(rules, count)}</p>
        </fieldset>
      </div>

      <footer>
        <button className="primary" onClick={() => update((d) => startGame(d))}>
          Start game
        </button>
      </footer>

      {sheet === 'settings' && (
        <Sheet title="Settings" onClose={() => setSheet(null)}>
          <SettingsList />
        </Sheet>
      )}
      {sheet === 'records' && (
        <Sheet title="Records" onClose={() => setSheet(null)}>
          <Records />
        </Sheet>
      )}
    </main>
  )
}

import { useState } from 'react'
import { activeThrows, removeThrow, replay, type Game } from '../engine/game'
import { describe } from '../engine/describe'
import type { Rules } from '../engine/engine'
import { series, setGame, type Prefs } from '../store/appState'
import { update, useData } from '../store/useStore'

export function rulesSummary({ mode, stopRule }: Rules, players: number) {
  if (mode === 'cutthroat')
    return 'Extra marks on a closed number give points to every opponent who hasn’t closed it. Close everything with the lowest score to win.'
  const win = ' Close everything with the highest score (ties count) to win.'
  if (players === 2) return 'Extra marks on a closed number score for you until your opponent closes it too.' + win
  if (stopRule === 'second')
    return 'Only the first player to close a number can score on it, and only until a second player closes it. Everyone still has to close it.' + win
  return 'Extra marks on a closed number score for you while anyone else still has it open.' + win
}

export const modeLabel = ({ mode, stopRule }: Rules, players: number) =>
  mode === 'cutthroat'
    ? 'Cutthroat'
    : players === 2
      ? 'Standard'
      : stopRule === 'all'
        ? 'Standard · all close'
        : 'Standard · 2nd closes'

export function RulesText({ rules, players }: { rules: Rules; players: number }) {
  return (
    <div className="prose">
      <h3>This game: {modeLabel(rules, players)}</h3>
      <p>{rulesSummary(rules, players)}</p>
      <h3>Marks</h3>
      <p>
        Close 20, 19, 18, 17, 16, 15 and Bull with three marks each. Single = 1, double = 2, treble = 3. Outer bull = 1
        mark (25 points), inner bull = 2 marks (50). There is no treble bull.
      </p>
      <p>Marks past the third are worth the number’s value, when points are available.</p>
      <h3>Scoreboard</h3>
      <ul>
        <li>Tap a player’s cell once per mark, or arm ×2 / ×3 first.</li>
        <li>
          A gold cell with <b>+</b> can score.
        </li>
        <li>
          <b>No pts</b> under a number: scoring is over, but some players still need to close it.
        </li>
        <li>A struck-through number is closed by everyone.</li>
      </ul>
    </div>
  )
}

const TOGGLES: [keyof Omit<Prefs, 'theme'>, string, string][] = [
  ['turns', 'Highlight whose turn', 'Adds a Next button. Any column stays tappable.'],
  ['wakeLock', 'Keep screen awake', 'While a game is on, where supported.'],
  ['haptics', 'Haptics', 'Not available in iPhone Safari.'],
  ['sound', 'Sound', 'Quiet clicks and chimes.'],
]

export function SettingsList() {
  const { prefs } = useData()
  const set = (patch: Partial<Prefs>) => update((d) => ({ ...d, prefs: { ...d.prefs, ...patch } }))
  return (
    <div className="settings">
      {TOGGLES.map(([key, label, hint]) => (
        <label key={key} className="toggle">
          <span>
            {label}
            <small>{hint}</small>
          </span>
          <input type="checkbox" checked={prefs[key]} onChange={(e) => set({ [key]: e.target.checked })} />
        </label>
      ))}
      <label className="toggle">
        <span>
          Light theme<small>Dark is easier on the eyes in a bar.</small>
        </span>
        <input type="checkbox" checked={prefs.theme === 'light'} onChange={(e) => set({ theme: e.target.checked ? 'light' : 'dark' })} />
      </label>
    </div>
  )
}

export function History({ game }: { game: Game }) {
  const { log } = replay(game)
  if (!activeThrows(game.ops).length) return <p className="empty">Nothing scored yet.</p>
  return (
    <>
      <p className="empty">Remove a wrong entry and everything after it is recalculated. Undo brings it back.</p>
      <ol className="history">
        {log
          .map((entry, i) => (
            <li key={entry.op.id}>
              <span className="n">{i + 1}</span>
              <span className={`what c${game.players[entry.op.player].color}`}>{describe(game, entry)}</span>
              <button
                className="ghost"
                aria-label={`Remove entry ${i + 1}`}
                onClick={() => update((d) => (d.game ? setGame(d, removeThrow(d.game, entry.op.id)) : d))}
              >
                Remove
              </button>
            </li>
          ))
          .reverse()}
      </ol>
    </>
  )
}

export function Records() {
  const { records } = useData()
  const [sure, setSure] = useState(false)
  if (!records.length) return <p className="empty">Finished games show up here.</p>
  const latest = records.at(-1)!
  return (
    <>
      <h3>Latest group</h3>
      <p className="tally">
        {series(records, latest.players).map((s) => (
          <span key={s.name}>
            {s.name} <b>{s.wins}</b>
          </span>
        ))}
      </p>
      <h3>Finished games</h3>
      <ol className="records">
        {[...records].reverse().map((r) => (
          <li key={r.id}>
            <small>
              {new Date(r.finishedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} ·{' '}
              {modeLabel(r.rules, r.players.length)}
            </small>
            <div>
              {r.players.map((name, i) => (
                <span key={i} className={i === r.winner ? 'won' : ''}>
                  {name} {r.scores[i]}
                </span>
              ))}
            </div>
          </li>
        ))}
      </ol>
      <button
        className="secondary wide"
        onClick={() => (sure ? update((d) => ({ ...d, records: [] })) : setSure(true))}
      >
        {sure ? 'Tap again to erase all records' : 'Clear records'}
      </button>
    </>
  )
}

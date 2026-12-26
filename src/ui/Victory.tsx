import { useEffect, useState } from 'react'
import { replay, type Game } from '../engine/game'
import { finalStandings, series, type GameRecord } from '../store/appState'
import { UndoIcon } from './icons'

interface Props {
  game: Game
  records: GameRecord[]
  onView: () => void
  onUndo: () => void
  onRematch: () => void
  onNew: () => void
}

export function Victory({ game, records, onView, onUndo, onRematch, onNew }: Props) {
  const { board, winner } = replay(game)
  // Ignore taps for a moment: people are often still tapping when the game ends.
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 700)
    return () => clearTimeout(t)
  }, [])
  if (winner === null) return null

  const champ = game.players[winner]
  const next = game.players[1].name
  const tally = series(records, game.players.map((p) => p.name))
  const played = tally.reduce((a, s) => a + s.wins, 0)

  return (
    <div className="victory" role="dialog" aria-modal="true" aria-label={`${champ.name} wins`}>
      <div className="dust-burst" aria-hidden="true">
        {Array.from({ length: 22 }, (_, i) => (
          <i key={i} style={{ '--a': `${(i * 360) / 22}deg`, '--d': `${90 + ((i * 47) % 110)}px`, '--w': `${(i % 5) * 30}ms` } as React.CSSProperties} />
        ))}
      </div>
      <div className={`winner c${champ.color}`}>
        <small>Winner</small>
        <h2>{champ.name}</h2>
        <svg className="underline" viewBox="0 0 300 30" aria-hidden="true">
          <path className="chalk" pathLength={1} d="M8 20C80 8 190 6 292 14M36 26C110 17 196 17 258 21" />
        </svg>
      </div>
      <ol className="standings">
        {finalStandings(game).map((p, rank) => (
          <li key={p} className={`c${game.players[p].color}`}>
            <span className="rank">{rank + 1}</span>
            <span className="name">{game.players[p].name}</span>
            <span className="closed">{board.marks[p].filter((m) => m >= 3).length}/7</span>
            <b>{board.scores[p]}</b>
          </li>
        ))}
      </ol>
      {played > 1 && (
        <p className="tally" aria-label="Games won by this group">
          {tally.map((s) => (
            <span key={s.name}>
              {s.name} <b>{s.wins}</b>
            </span>
          ))}
        </p>
      )}
      <div className={ready ? 'actions' : 'actions waiting'}>
        <button className="primary" disabled={!ready} onClick={onRematch}>
          Play again
          <small>{next} throws first</small>
        </button>
        <div className="row">
          <button className="secondary" disabled={!ready} onClick={onView}>
            View board
          </button>
          <button className="secondary" disabled={!ready} onClick={onNew}>
            New game
          </button>
        </div>
        <button className="ghost" disabled={!ready} onClick={onUndo}>
          <UndoIcon /> Undo winning dart
        </button>
      </div>
    </div>
  )
}

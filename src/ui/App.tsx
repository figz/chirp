import { useEffect } from 'react'
import { replay } from '../engine/game'
import { useData } from '../store/useStore'
import { Board } from './Board'
import { Setup } from './Setup'
import { useWakeLock } from './useWakeLock'

export function App() {
  const { game, prefs } = useData()

  useEffect(() => {
    document.documentElement.dataset.theme = prefs.theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', prefs.theme === 'dark' ? '#141d19' : '#f1ecdf')
  }, [prefs.theme])

  useWakeLock(prefs.wakeLock && !!game && replay(game).winner === null)

  // Keyed by id so transient UI (armed multiplier, open sheets) never leaks into the next game.
  return game ? <Board key={game.id} game={game} /> : <Setup />
}

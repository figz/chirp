import { describe, expect, it } from 'vitest'
import { addThrow, redo, replay, undo } from '../engine/game'
import { TARGETS } from '../engine/engine'
import { STORAGE_KEY, defaultData, load, rematch, save, series, setGame, startGame, type AppData } from './appState'

const memory = () => {
  const map = new Map<string, string>()
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  }
}

const win = (data: AppData, player: number): AppData => {
  let game = data.game!
  for (const t of TARGETS)
    for (let i = 0; i < 3; i++) game = addThrow(game, player, t, 1)!
  return setGame(data, game, 123)
}

describe('persistence', () => {
  it('restores the game with its undo and redo history', () => {
    let data = startGame(defaultData(), 'a')
    let game = addThrow(data.game!, 0, 20, 3)!
    game = addThrow(game, 0, 20, 2)!
    game = undo(game)
    data = setGame(data, game)
    const storage = memory()
    save(storage, data)
    const restored = load(storage)
    expect(restored).toEqual(data)
    expect(replay(redo(restored.game!)).board.scores).toEqual([40, 0])
    expect(replay(undo(restored.game!)).board.marks[0][0]).toBe(0)
  })

  it('falls back safely on corrupt or unavailable storage', () => {
    const storage = memory()
    storage.setItem(STORAGE_KEY, '{nope')
    expect(load(storage)).toEqual(defaultData())
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, game: { ops: 4 } }))
    expect(load(storage).game).toBeNull()
    expect(load(undefined)).toEqual(defaultData())
    expect(() => save({ getItem: () => null, setItem: () => { throw new Error('full') } }, defaultData())).not.toThrow()
  })
})

describe('records and rematch', () => {
  it('records a win, and removes it if the win is undone', () => {
    const data = win(startGame(defaultData(), 'a'), 0)
    expect(data.records).toHaveLength(1)
    expect(setGame(data, undo(data.game!)).records).toHaveLength(0)
  })

  it('rotates the first player and keeps a running tally', () => {
    let data = win(startGame(defaultData(), 'a'), 0)
    data = rematch(data, 'b')
    expect(data.game!.players.map((p) => p.name)).toEqual(['Player 2', 'Player 1'])
    data = win(data, 1)
    expect(series(data.records, ['Player 1', 'Player 2'])).toEqual([
      { name: 'Player 1', wins: 2 },
      { name: 'Player 2', wins: 0 },
    ])
  })

  it('substitutes default names for blank ones', () => {
    const base = defaultData()
    base.setup.players[0].name = '   '
    expect(startGame(base).game!.players[0].name).toBe('Player 1')
  })
})

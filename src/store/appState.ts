// Application data, its transitions, and persistence. Framework-free.
import { standings, type Rules } from '../engine/engine'
import { createGame, replay, type Game, type Player } from '../engine/game'

export const STORAGE_KEY = 'chalk-cricket/v1'
export const COLOR_COUNT = 6
export const MAX_NAME = 16

export interface Setup {
  count: 2 | 3 | 4
  players: Player[] // always four; the first `count` play
  rules: Rules
}
export interface Prefs {
  theme: 'dark' | 'light'
  haptics: boolean
  sound: boolean
  wakeLock: boolean
  turns: boolean
}
export interface GameRecord {
  id: string
  finishedAt: number
  rules: Rules
  winner: number
  players: string[]
  scores: number[]
}
export interface AppData {
  version: 1
  setup: Setup
  prefs: Prefs
  game: Game | null
  records: GameRecord[]
}

export function defaultData(): AppData {
  return {
    version: 1,
    setup: {
      count: 2,
      players: [0, 1, 2, 3].map((i) => ({ name: '', color: i })),
      rules: { mode: 'standard', stopRule: 'all' },
    },
    prefs: { theme: 'dark', haptics: true, sound: false, wakeLock: true, turns: false },
    game: null,
    records: [],
  }
}

export const displayName = (name: string, index: number) => name.trim() || `Player ${index + 1}`

export function startGame(data: AppData, id: string = newId()): AppData {
  const { setup } = data
  const players = setup.players
    .slice(0, setup.count)
    .map((p, i) => ({ ...p, name: displayName(p.name, i) }))
  return { ...data, game: createGame(id, players, { ...setup.rules }) }
}

/** Same players and rules; whoever threw second now throws first. */
export function rematch(data: AppData, id: string = newId()): AppData {
  if (!data.game) return data
  const { players, rules } = data.game
  const rotated = [...players.slice(1), players[0]]
  const setup: Setup = {
    ...data.setup,
    count: rotated.length as Setup['count'],
    players: [...rotated, ...data.setup.players.slice(rotated.length)],
    rules,
  }
  return { ...data, setup, game: createGame(id, rotated, rules) }
}

/** Replaces the current game and keeps the completed-game record in step with it. */
export function setGame(data: AppData, game: Game | null, now = Date.now()): AppData {
  if (!game) return { ...data, game }
  const { winner, board } = replay(game)
  const previous = data.records.find((r) => r.id === game.id)
  const others = data.records.filter((r) => r.id !== game.id)
  if (winner === null) return { ...data, game, records: previous ? others : data.records }
  const record: GameRecord = {
    id: game.id,
    finishedAt: previous?.finishedAt ?? now,
    rules: game.rules,
    winner,
    players: game.players.map((p) => p.name),
    scores: board.scores,
  }
  return { ...data, game, records: [...others, record].slice(-200) }
}

const groupKey = (names: string[]) => names.map((n) => n.toLowerCase()).sort().join('\u0000')

/** Wins per player across every completed game played by this same group. */
export function series(records: GameRecord[], names: string[]): { name: string; wins: number }[] {
  const key = groupKey(names)
  const mine = records.filter((r) => groupKey(r.players) === key)
  return names.map((name) => ({
    name,
    wins: mine.filter((r) => r.players[r.winner].toLowerCase() === name.toLowerCase()).length,
  }))
}

export const finalStandings = (game: Game) => {
  const { board, winner } = replay(game)
  return standings(game.rules, board, winner)
}

export const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

type Store = Pick<Storage, 'getItem' | 'setItem'>

/** Never throws: a corrupt or unavailable store falls back to defaults. */
export function load(storage: Store | undefined): AppData {
  const base = defaultData()
  try {
    const raw = storage?.getItem(STORAGE_KEY)
    if (!raw) return base
    const saved = JSON.parse(raw) as Partial<AppData>
    if (saved.version !== 1) return base
    const data: AppData = {
      version: 1,
      setup: saved.setup?.players?.length === 4 ? saved.setup : base.setup,
      prefs: { ...base.prefs, ...saved.prefs },
      game: saved.game ?? null,
      records: Array.isArray(saved.records) ? saved.records : [],
    }
    if (data.game) {
      try {
        replay(data.game)
      } catch {
        data.game = null
      }
    }
    return data
  } catch {
    return base
  }
}

export function save(storage: Store | undefined, data: AppData): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // Private mode or quota exceeded: keep playing in memory.
  }
}

// A game is an append-only log of operations; the board is always derived from it.
// That makes undo, redo and removing an earlier entry exact by construction.
import {
  applyThrow,
  emptyBoard,
  isValidThrow,
  qualifiesToWin,
  type BoardState,
  type Multiplier,
  type Rules,
  type Target,
  type ThrowResult,
} from './engine'

export interface Player {
  name: string
  color: number
}

export interface ThrowOp {
  type: 'throw'
  id: number
  player: number
  target: Target
  marks: Multiplier
}
export interface RemoveOp {
  type: 'remove'
  id: number
  ref: number
}
export type Op = ThrowOp | RemoveOp

export interface Game {
  id: string
  startedAt: number
  players: Player[]
  rules: Rules
  ops: Op[]
  redo: Op[]
  nextId: number
  /** highlighted player when turn tracking is on; cosmetic only */
  turn: number
}

export interface LogEntry {
  op: ThrowOp
  result: ThrowResult
}

export interface Replay {
  board: BoardState
  log: LogEntry[]
  winner: number | null
}

export function createGame(id: string, players: Player[], rules: Rules, now = Date.now()): Game {
  return { id, startedAt: now, players, rules, ops: [], redo: [], nextId: 1, turn: 0 }
}

export function activeThrows(ops: Op[]): ThrowOp[] {
  const removed = new Set<number>()
  for (const op of ops) if (op.type === 'remove') removed.add(op.ref)
  return ops.filter((op): op is ThrowOp => op.type === 'throw' && !removed.has(op.id))
}

export function replay(game: Game): Replay {
  const n = game.players.length
  let board = emptyBoard(n)
  const log: LogEntry[] = []
  // Step at which each player most recently started qualifying to win.
  const since: (number | null)[] = Array(n).fill(null)
  activeThrows(game.ops).forEach((op, step) => {
    const result = applyThrow(game.rules, board, op.player, op.target, op.marks)
    board = result.board
    log.push({ op, result })
    for (let p = 0; p < n; p++) {
      if (!qualifiesToWin(game.rules, board, p)) since[p] = null
      else since[p] ??= step
    }
  })
  // Earliest to qualify wins; a simultaneous tie goes in throwing order from the thrower.
  const thrower = log.at(-1)?.op.player ?? 0
  const order = (p: number) => (p - thrower + n) % n
  const winner =
    since
      .map((s, p) => ({ s, p }))
      .filter((x): x is { s: number; p: number } => x.s !== null)
      .sort((a, b) => a.s - b.s || order(a.p) - order(b.p))[0]?.p ?? null
  return { board, log, winner }
}

/** Records a dart. Returns null (and records nothing) if it would change nothing. */
export function addThrow(game: Game, player: number, target: Target, marks: Multiplier): Game | null {
  if (!isValidThrow(target, marks)) return null
  const { board, winner } = replay(game)
  if (winner !== null) return null
  if (!applyThrow(game.rules, board, player, target, marks).effective) return null
  const op: ThrowOp = { type: 'throw', id: game.nextId, player, target, marks }
  return { ...game, ops: [...game.ops, op], redo: [], nextId: game.nextId + 1 }
}

export function removeThrow(game: Game, ref: number): Game {
  if (!activeThrows(game.ops).some((op) => op.id === ref)) return game
  const op: RemoveOp = { type: 'remove', id: game.nextId, ref }
  return { ...game, ops: [...game.ops, op], redo: [], nextId: game.nextId + 1 }
}

export function undo(game: Game): Game {
  const last = game.ops.at(-1)
  if (!last) return game
  return { ...game, ops: game.ops.slice(0, -1), redo: [...game.redo, last] }
}

export function redo(game: Game): Game {
  const op = game.redo.at(-1)
  if (!op) return game
  return { ...game, ops: [...game.ops, op], redo: game.redo.slice(0, -1) }
}

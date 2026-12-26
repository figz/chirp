// Pure Cricket scoring rules. No UI, storage or browser dependencies.

export const TARGETS = [20, 19, 18, 17, 16, 15, 25] as const
export type Target = (typeof TARGETS)[number]
export const BULL: Target = 25

export type Mode = 'standard' | 'cutthroat'
/** Standard mode only: when does a number stop being worth points? */
export type StopRule = 'all' | 'second'
export interface Rules {
  mode: Mode
  stopRule: StopRule
}

export type Multiplier = 1 | 2 | 3

export interface BoardState {
  /** marks[player][targetIndex], capped at 3 */
  marks: number[][]
  scores: number[]
}

export interface ThrowResult {
  board: BoardState
  /** false when the dart changes nothing; callers must not record it */
  effective: boolean
  marksAdded: number
  /** points added to each player by this dart */
  awards: number[]
  /** true when this dart took the thrower to three marks */
  closed: boolean
}

export const targetIndex = (t: Target) => TARGETS.indexOf(t)

export function emptyBoard(players: number): BoardState {
  return {
    marks: Array.from({ length: players }, () => TARGETS.map(() => 0)),
    scores: Array(players).fill(0),
  }
}

export function isValidThrow(target: Target, multiplier: number): boolean {
  // There is no triple bull.
  return multiplier >= 1 && multiplier <= (target === BULL ? 2 : 3)
}

const closedCount = (board: BoardState, ti: number) =>
  board.marks.filter((m) => m[ti] >= 3).length

/** Who would receive points for one extra mark by `player` on `target`. */
function recipients(rules: Rules, board: BoardState, player: number, ti: number): number[] {
  if (board.marks[player][ti] < 3) return []
  const open = board.marks.map((_, p) => p).filter((p) => p !== player && board.marks[p][ti] < 3)
  if (rules.mode === 'cutthroat') return open
  if (rules.stopRule === 'second') return closedCount(board, ti) === 1 ? [player] : []
  return open.length > 0 ? [player] : []
}

export function canScore(rules: Rules, board: BoardState, player: number, target: Target): boolean {
  return recipients(rules, board, player, targetIndex(target)).length > 0
}

export type CellStatus =
  | 'open' // player still needs marks
  | 'scoring' // closed, and extra marks are worth points
  | 'spent' // closed, no points available, others still closing
  | 'done' // everyone has closed

export function cellStatus(rules: Rules, board: BoardState, player: number, target: Target): CellStatus {
  const ti = targetIndex(target)
  if (closedCount(board, ti) === board.marks.length) return 'done'
  if (board.marks[player][ti] < 3) return 'open'
  return canScore(rules, board, player, target) ? 'scoring' : 'spent'
}

export type RowStatus = 'live' | 'no-points' | 'done'

/** 'no-points' means nobody can ever score here again but someone still needs marks. */
export function rowStatus(rules: Rules, board: BoardState, target: Target): RowStatus {
  const ti = targetIndex(target)
  const closed = closedCount(board, ti)
  if (closed === board.marks.length) return 'done'
  if (rules.mode === 'standard' && rules.stopRule === 'second' && closed >= 2) return 'no-points'
  return 'live'
}

/** Applies one dart, one mark at a time, re-checking scoring eligibility after each. */
export function applyThrow(
  rules: Rules,
  board: BoardState,
  player: number,
  target: Target,
  multiplier: Multiplier,
): ThrowResult {
  if (!isValidThrow(target, multiplier)) throw new Error(`Invalid throw: ${multiplier} x ${target}`)
  const ti = targetIndex(target)
  const next: BoardState = { marks: board.marks.map((m) => m.slice()), scores: board.scores.slice() }
  const awards = next.scores.map(() => 0)
  let marksAdded = 0
  for (let i = 0; i < multiplier; i++) {
    if (next.marks[player][ti] < 3) {
      next.marks[player][ti]++
      marksAdded++
      continue
    }
    for (const p of recipients(rules, next, player, ti)) {
      next.scores[p] += target
      awards[p] += target
    }
  }
  return {
    board: next,
    effective: marksAdded > 0 || awards.some((a) => a > 0),
    marksAdded,
    awards,
    closed: marksAdded > 0 && next.marks[player][ti] === 3,
  }
}

export const hasClosedAll = (board: BoardState, player: number) => board.marks[player].every((m) => m >= 3)

/** Closed everything with the best score (ties count). */
export function qualifiesToWin(rules: Rules, board: BoardState, player: number): boolean {
  if (!hasClosedAll(board, player)) return false
  const mine = board.scores[player]
  return board.scores.every((s) => (rules.mode === 'cutthroat' ? mine <= s : mine >= s))
}

/** Player indices from best to worst. */
export function standings(rules: Rules, board: BoardState, winner: number | null): number[] {
  const sign = rules.mode === 'cutthroat' ? 1 : -1
  const closed = (p: number) => board.marks[p].reduce((a, b) => a + b, 0)
  return board.scores
    .map((_, p) => p)
    .sort((a, b) => {
      if (a === winner) return -1
      if (b === winner) return 1
      return sign * (board.scores[a] - board.scores[b]) || closed(b) - closed(a)
    })
}

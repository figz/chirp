import { BULL } from './engine'
import type { Game, LogEntry } from './game'

export const targetName = (t: number) => (t === BULL ? 'Bull' : String(t))

/** e.g. "Eric · 20 · +20" or "Eric · 20 · Lily +20, Ryan +20" */
export function describe(game: Game, { op, result }: LogEntry): string {
  const name = (p: number) => game.players[p].name
  const parts: string[] = []
  if (result.closed) parts.push('closed')
  else if (result.marksAdded) parts.push(result.marksAdded === 1 ? '1 mark' : `${result.marksAdded} marks`)
  const points = result.awards
    .map((a, p) => ({ a, p }))
    .filter((x) => x.a > 0)
    .map((x) => (x.p === op.player ? `+${x.a}` : `${name(x.p)} +${x.a}`))
    .join(', ')
  if (points) parts.push(points)
  return `${name(op.player)} · ${targetName(op.target)} · ${parts.join(', ') || 'no effect'}`
}

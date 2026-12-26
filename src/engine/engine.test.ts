import { describe, expect, it } from 'vitest'
import {
  TARGETS, applyThrow, canScore, cellStatus, emptyBoard, isValidThrow, qualifiesToWin, rowStatus, standings,
  type BoardState, type Multiplier, type Rules, type Target,
} from './engine'
import { activeThrows, addThrow, createGame, redo, removeThrow, replay, undo, type Game } from './game'
import { describe as label } from './describe'

const ALL: Rules = { mode: 'standard', stopRule: 'all' }
const SECOND: Rules = { mode: 'standard', stopRule: 'second' }
const CUT: Rules = { mode: 'cutthroat', stopRule: 'all' }
const NAMES = ['Eric', 'Michelle', 'Lily', 'Ryan']

const game = (rules: Rules, n = 4) =>
  createGame('g', NAMES.slice(0, n).map((name, color) => ({ name, color })), rules, 0)

type Dart = [player: number, target: Target, marks?: Multiplier]
const play = (g: Game, ...darts: Dart[]) =>
  darts.reduce((acc, [p, t, m = 1]) => addThrow(acc, p, t, m) ?? acc, g)
const closeAll = (p: number, skip: Target[] = []): Dart[] =>
  TARGETS.filter((t) => !skip.includes(t)).flatMap((t): Dart[] =>
    t === 25 ? [[p, t, 2], [p, t, 1]] : [[p, t, 3]])
const scores = (g: Game) => replay(g).board.scores
const marks = (g: Game, p: number, t: Target) => replay(g).board.marks[p][TARGETS.indexOf(t)]

/** Eric closed, Michelle closed, Lily 2 marks, Ryan 1 mark on 20 */
const spec = (rules: Rules) => play(game(rules), [0, 20, 3], [1, 20, 3], [2, 20, 2], [3, 20, 1])

describe('marks', () => {
  it.each([2, 3, 4])('tracks single, double and triple with %i players', (n) => {
    let g = game(ALL, n)
    g = play(g, [0, 20, 1], [n - 1, 19, 2], [1, 18, 3])
    expect([marks(g, 0, 20), marks(g, n - 1, 19), marks(g, 1, 18)]).toEqual([1, 2, 3])
    expect(scores(g)).toEqual(Array(n).fill(0))
  })

  it('counts outer bull as 1 mark worth 25 and inner as 2 worth 50', () => {
    let g = play(game(ALL, 2), [0, 25, 2], [0, 25, 1])
    expect(marks(g, 0, 25)).toBe(3)
    g = play(g, [0, 25, 1])
    expect(scores(g)[0]).toBe(25)
    g = play(g, [0, 25, 2])
    expect(scores(g)[0]).toBe(75)
  })

  it('has no triple bull', () => {
    expect(isValidThrow(25, 3)).toBe(false)
    expect(addThrow(game(ALL), 0, 25, 3)).toBeNull()
    expect(() => applyThrow(ALL, emptyBoard(2), 0, 25, 3)).toThrow()
  })

  it.each([ALL, SECOND])('splits overflow into closing and scoring ($stopRule)', (rules) => {
    const g = play(game(rules), [0, 20, 2], [0, 20, 3])
    expect(marks(g, 0, 20)).toBe(3)
    expect(scores(g)).toEqual([40, 0, 0, 0])
  })

  it('scores bull overflow', () => {
    const g = play(game(ALL, 2), [0, 25, 2], [0, 25, 2])
    expect(scores(g)).toEqual([25, 0])
  })
})

describe('standard: everyone closes', () => {
  it('matches the four-player example', () => {
    let g = spec(ALL)
    g = play(g, [0, 20, 1])
    expect(scores(g)).toEqual([20, 0, 0, 0])
    g = play(g, [1, 20, 3])
    expect(scores(g)).toEqual([20, 60, 0, 0])
    g = play(g, [2, 20, 2])
    expect(marks(g, 2, 20)).toBe(3)
    expect(scores(g)).toEqual([20, 60, 20, 0])
  })

  it('stops scoring once everyone has closed', () => {
    let g = play(spec(ALL), [2, 20, 1], [3, 20, 2])
    expect(rowStatus(ALL, replay(g).board, 20)).toBe('done')
    for (let p = 0; p < 4; p++) expect(addThrow(g, p, 20, 3)).toBeNull()
  })

  it('gives nothing for the overflow of the last player to close', () => {
    const g = play(game(ALL, 2), [0, 20, 3], [1, 20, 2], [1, 20, 3])
    expect(scores(g)).toEqual([0, 0])
  })
})

describe('standard: second player closes', () => {
  it('gives only the first closer points, until a second closes', () => {
    let g = play(game(SECOND), [0, 20, 3], [0, 20, 1])
    expect(scores(g)[0]).toBe(20)
    g = play(g, [1, 20, 3])
    const { board } = replay(g)
    expect(canScore(SECOND, board, 0, 20)).toBe(false)
    expect(canScore(SECOND, board, 1, 20)).toBe(false)
    expect(rowStatus(SECOND, board, 20)).toBe('no-points')
    expect(cellStatus(SECOND, board, 0, 20)).toBe('spent')
    expect(cellStatus(SECOND, board, 2, 20)).toBe('open')
    expect(addThrow(g, 0, 20, 1)).toBeNull()
    expect(addThrow(g, 1, 20, 1)).toBeNull()
  })

  it('gives the second closer no overflow', () => {
    const g = play(game(SECOND), [0, 20, 3], [1, 20, 2], [1, 20, 3])
    expect(marks(g, 1, 20)).toBe(3)
    expect(scores(g)).toEqual([0, 0, 0, 0])
  })

  it('lets the others still close, without points', () => {
    const g = play(game(SECOND), [0, 20, 3], [1, 20, 3], [2, 20, 3], [3, 20, 3], [2, 20, 3])
    expect([marks(g, 2, 20), marks(g, 3, 20)]).toEqual([3, 3])
    expect(scores(g)).toEqual([0, 0, 0, 0])
    expect(rowStatus(SECOND, replay(g).board, 20)).toBe('done')
  })

  it('is identical to everyone-closes with two players', () => {
    let seed = 7
    const rand = (n: number) => (seed = (seed * 48271) % 2147483647) % n
    for (let round = 0; round < 200; round++) {
      let a = game(ALL, 2)
      let b = game(SECOND, 2)
      for (let i = 0; i < 60; i++) {
        const t = TARGETS[rand(7)]
        const dart: Dart = [rand(2), t, (1 + rand(t === 25 ? 2 : 3)) as Multiplier]
        a = play(a, dart)
        b = play(b, dart)
      }
      expect(replay(a).board).toEqual(replay(b).board)
      expect(replay(a).winner).toBe(replay(b).winner)
    }
  })
})

describe('cutthroat', () => {
  it('matches the four-player example', () => {
    const g = play(spec(CUT), [0, 20, 3])
    expect(scores(g)).toEqual([0, 0, 60, 60])
    expect(label(g, replay(g).log.at(-1)!)).toBe('Eric · 20 · Lily +60, Ryan +60')
  })

  it('re-checks eligibility mark by mark, including the closing dart', () => {
    const g = play(game(CUT, 3), [1, 20, 3], [0, 20, 2], [0, 20, 3])
    expect(scores(g)).toEqual([0, 0, 40])
  })

  it('does nothing once every opponent has closed', () => {
    const g = play(game(CUT, 2), [0, 20, 3], [1, 20, 3])
    expect(addThrow(g, 0, 20, 1)).toBeNull()
  })
})

describe('winning', () => {
  it.each([ALL, SECOND, CUT])('wins on closing everything with a tied score ($mode $stopRule)', (rules) => {
    const g = play(game(rules), ...closeAll(2))
    expect(replay(g).winner).toBe(2)
    expect(addThrow(g, 0, 20, 1)).toBeNull()
  })

  it.each([ALL, SECOND])('makes a closed player who is behind keep playing ($stopRule)', (rules) => {
    let g = play(game(rules, 2), [1, 15, 3], [1, 15, 3], ...closeAll(0, [15]))
    expect(scores(g)).toEqual([0, 45])
    g = play(g, [0, 15, 3])
    expect(replay(g).winner).toBeNull()
    g = play(g, [0, 20, 2])
    expect(replay(g).winner).toBeNull() // 40 < 45
    g = play(g, [0, 20, 1])
    expect(replay(g).winner).toBe(0) // 60 >= 45
  })

  it('wins on exactly catching up', () => {
    let g = play(game(ALL, 2), [1, 20, 3], [1, 20, 1], ...closeAll(0))
    expect(replay(g).winner).toBeNull()
    g = play(game(ALL, 2), [1, 19, 3], [1, 19, 1], ...closeAll(0, [19]), [0, 20, 1])
    expect(scores(g)).toEqual([20, 19])
    g = play(g, [0, 19, 3])
    expect(replay(g).winner).toBe(0)
  })

  it('cutthroat: another player’s dart can hand victory to a closed player', () => {
    // Michelle and Lily give Eric points; Eric then closes everything but is not lowest.
    let g = play(game(CUT, 3), [1, 20, 3], [1, 20, 2], ...closeAll(0, [20]), [0, 20, 3])
    expect(scores(g)).toEqual([40, 0, 40])
    expect(replay(g).winner).toBeNull()
    g = play(g, [2, 19, 3]) // closes 19, no points
    expect(replay(g).winner).toBeNull()
    g = play(g, [2, 19, 3]) // +57 to Michelle only: Eric is now tied lowest
    expect(scores(g)).toEqual([40, 57, 40])
    expect(replay(g).winner).toBe(0)
  })

  it('qualifies only with everything closed and best score', () => {
    const board: BoardState = { marks: [TARGETS.map(() => 3), TARGETS.map(() => 0)], scores: [10, 10] }
    expect(qualifiesToWin(ALL, board, 0)).toBe(true)
    expect(qualifiesToWin(CUT, board, 0)).toBe(true)
    expect(qualifiesToWin(ALL, board, 1)).toBe(false)
  })

  it('ranks standings low-first in cutthroat', () => {
    const board = { ...emptyBoard(3), scores: [30, 10, 20] }
    expect(standings(CUT, board, null)).toEqual([1, 2, 0])
    expect(standings(ALL, board, null)).toEqual([0, 2, 1])
  })
})

describe('undo and redo', () => {
  const check = (g: Game) => {
    const before = replay(g)
    const undone = undo(g)
    expect(replay(redo(undone))).toEqual(before)
    return replay(undone)
  }

  it('reverts a multiplier entry and its overflow as one action', () => {
    const g = play(game(ALL), [0, 20, 2], [0, 20, 3])
    const u = check(g)
    expect(u.board.marks[0][0]).toBe(2)
    expect(u.board.scores[0]).toBe(0)
  })

  it('reverts cutthroat points from several opponents', () => {
    const g = play(spec(CUT), [0, 20, 3])
    expect(check(g).board.scores).toEqual([0, 0, 0, 0])
  })

  it('restores scoring eligibility after a second close', () => {
    const g = play(game(SECOND), [0, 20, 3], [1, 20, 3])
    expect(canScore(SECOND, check(g).board, 0, 20)).toBe(true)
  })

  it('reverts a winning dart', () => {
    const g = play(game(ALL, 2), ...closeAll(0))
    expect(replay(g).winner).toBe(0)
    expect(check(g).winner).toBeNull()
  })

  it('unwinds a whole game and clears redo on a new dart', () => {
    const full = play(game(CUT), ...closeAll(0))
    let g = full
    while (g.ops.length) g = undo(g)
    expect(replay(g).board).toEqual(emptyBoard(4))
    while (g.redo.length) g = redo(g)
    expect(replay(g)).toEqual(replay(full))
    expect(play(undo(full), [1, 20, 1]).redo).toEqual([])
  })

  it('removes an earlier entry, recomputes, and can undo the removal', () => {
    const g = play(game(ALL, 2), [0, 20, 3], [0, 20, 1], [0, 19, 1])
    const removed = removeThrow(g, activeThrows(g.ops)[0].id)
    expect(replay(removed).board.marks[0].slice(0, 2)).toEqual([1, 1])
    expect(scores(removed)).toEqual([0, 0])
    expect(replay(undo(removed))).toEqual(replay(g))
  })

  it('does not record no-op taps', () => {
    const g = play(game(ALL, 2), [0, 20, 3], [1, 20, 3])
    expect(addThrow(g, 0, 20, 1)).toBeNull()
    expect(play(g, [0, 20, 1]).ops).toHaveLength(2)
  })
})

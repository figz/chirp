import { expect, type Page } from '@playwright/test'
import { TARGETS, type Multiplier, type Rules, type Target } from '../src/engine/engine'
import { addThrow, createGame } from '../src/engine/game'
import { STORAGE_KEY, defaultData, type AppData } from '../src/store/appState'

export type Dart = [player: number, target: Target, marks?: Multiplier]

export function gameData(names: string[], darts: Dart[] = [], rules: Partial<Rules> = {}): AppData {
  const players = names.map((name, color) => ({ name, color }))
  let game = createGame('e2e', players, { mode: 'standard', stopRule: 'all', ...rules })
  for (const [p, t, m = 1] of darts) {
    const next = addThrow(game, p, t, m)
    if (!next) throw new Error(`no-op dart in fixture: ${p} ${t} ${m}`)
    game = next
  }
  return { ...defaultData(), game }
}

/** Seeds storage once per tab, so reloads see whatever the app saved. */
export async function open(page: Page, data?: AppData) {
  if (data)
    await page.addInitScript(
      ([key, value]) => {
        if (sessionStorage.getItem('seeded')) return
        sessionStorage.setItem('seeded', '1')
        localStorage.setItem(key, value)
      },
      [STORAGE_KEY, JSON.stringify(data)],
    )
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
}

export const cell = (page: Page, p: number, t: Target) => page.getByTestId(`cell-${p}-${t}`)
export const score = (page: Page, p: number) => page.getByTestId(`score-${p}`)

export const almostWon: Dart[] = TARGETS.filter((t) => t !== 25).map((t): Dart => [0, t, 3])

/** Nothing scrolls, and every control is fully on screen and big enough to hit. */
export async function expectFits(page: Page) {
  const report = await page.evaluate(() => {
    const vw = window.innerWidth
    const vh = window.innerHeight
    const root = document.scrollingElement!
    const bad: string[] = []
    let minCell = { w: Infinity, h: Infinity }
    for (const el of document.querySelectorAll<HTMLElement>('.game button, .game .target')) {
      const r = el.getBoundingClientRect()
      if (r.left < -0.5 || r.top < -0.5 || r.right > vw + 0.5 || r.bottom > vh + 0.5)
        bad.push(`${el.dataset.testid ?? el.textContent} ${Math.round(r.right)}x${Math.round(r.bottom)} in ${vw}x${vh}`)
      if (el.classList.contains('cell')) minCell = { w: Math.min(minCell.w, r.width), h: Math.min(minCell.h, r.height) }
    }
    return { bad, scroll: [root.scrollWidth - vw, root.scrollHeight - vh], minCell }
  })
  expect(report.bad).toEqual([])
  expect(report.scroll[0]).toBeLessThanOrEqual(0)
  expect(report.scroll[1]).toBeLessThanOrEqual(0)
  return report.minCell
}

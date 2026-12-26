import { test } from '@playwright/test'
import { almostWon, cell, gameData, open, type Dart } from './helpers'

test.skip(!process.env.SHOTS, 'run with npm run screenshots')

const FOUR = ['Eric', 'Michelle', 'Lily', 'Ryan']
const midGame: Dart[] = [
  [0, 20, 3], [1, 19, 2], [2, 18, 1], [3, 20, 2], [0, 20], [1, 20, 3], [0, 19, 3], [2, 20, 2], [3, 25],
  [0, 18, 2], [1, 19], [1, 19, 2], [2, 17, 3], [3, 16, 3], [0, 16], [1, 18, 3], [2, 17], [3, 20],
  [0, 15, 3], [1, 15], [2, 15, 3], [3, 15, 3], [0, 25, 2], [2, 25],
]
const shot = async (page: import('@playwright/test').Page, name: string) => {
  await page.waitForTimeout(450)
  await page.screenshot({ path: `screenshots/${name}.png` })
}

test('setup', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: '4', exact: true }).tap()
  for (const [i, name] of FOUR.entries()) await page.getByRole('textbox').nth(i).fill(name)
  await page.getByRole('textbox').nth(3).blur()
  await shot(page, '1-setup')
})

test('two players', async ({ page }) => {
  await open(
    page,
    gameData(['Eric', 'Michelle'], [[0, 20, 3], [0, 20], [1, 20, 2], [1, 19, 3], [0, 18, 2], [1, 19], [0, 17], [1, 25, 2], [0, 15, 3], [1, 15, 3]]),
  )
  await shot(page, '2-two-players')
})

test('four players', async ({ page }) => {
  await open(page, gameData(FOUR, midGame))
  await shot(page, '3-four-players')
  await page.getByRole('button', { name: 'Triple' }).tap()
  await shot(page, '3b-multiplier-armed')
})

test('three players, second closer rule', async ({ page }) => {
  await open(page, gameData(FOUR.slice(0, 3), [[0, 20, 3], [0, 20], [1, 20, 3], [2, 19, 2], [1, 18, 3], [1, 18, 2]], { stopRule: 'second' }))
  await shot(page, '6-three-players')
})

test('cutthroat feedback', async ({ page }) => {
  await open(page, gameData(FOUR, [[0, 20, 3], [1, 20, 3], [2, 19, 3], [3, 18, 2], [2, 20, 2], [1, 17, 2]], { mode: 'cutthroat' }))
  await page.getByRole('button', { name: 'Triple' }).tap()
  await cell(page, 0, 20).tap()
  await page.waitForTimeout(200)
  await page.screenshot({ path: 'screenshots/4-cutthroat.png' })
})

test('victory', async ({ page }) => {
  await open(page, gameData(['Eric', 'Michelle', 'Lily'], [[1, 20, 3], [1, 19, 3], [1, 19], [2, 18, 3], [2, 18], [2, 16, 2], ...almostWon, [0, 20], [0, 20], [0, 20], [1, 17, 2], [0, 25, 2]]))
  await cell(page, 0, 25).tap()
  await page.waitForTimeout(900)
  await shot(page, '5-victory')
})

test('small phone, menu and history', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const data = gameData(['Bartholomew', 'Michelle', 'Lily', 'Ryan'], midGame)
  data.prefs.turns = true
  await open(page, data)
  await shot(page, '8-small-phone')
  await page.getByTestId('last-action').tap()
  await shot(page, '9-history')
})

test('light theme', async ({ page }) => {
  const data = gameData(FOUR, midGame)
  data.prefs.theme = 'light'
  data.prefs.turns = true
  await open(page, data)
  await shot(page, '7-light')
})

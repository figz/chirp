import { expect, test } from '@playwright/test'
import { almostWon, cell, expectFits, gameData, open, score } from './helpers'

const LONG = ['Bartholomew Jr.!', 'WWWWWWWWWWWWWWWW', 'Maximiliana Rose', 'Christopher-Lee']

test('setup: names, order and mode are used and remembered', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: '4', exact: true }).tap()
  const inputs = page.getByRole('textbox')
  await inputs.nth(0).fill('Eric')
  await inputs.nth(1).fill('Michelle')
  await page.getByRole('button', { name: 'Move player 2 earlier' }).tap()
  await expect(inputs.nth(0)).toHaveValue('Michelle')
  await page.getByRole('radio', { name: 'A second player closes the number' }).tap()
  await page.getByRole('button', { name: 'Start game' }).tap()
  await expect(page.getByTestId('head-0')).toContainText('Michelle')
  await expect(page.getByTestId('head-3')).toContainText('Player 4')
  await expect(page.locator('.topbar')).toContainText('2nd closes')

  await page.getByRole('button', { name: 'Menu' }).tap()
  await page.getByRole('button', { name: 'New game' }).tap()
  await expect(page.getByRole('textbox').nth(1)).toHaveValue('Eric')
})

test('setup never scrolls sideways', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: '4', exact: true }).tap()
  await page.getByRole('textbox').nth(3).fill('WWWWWWWWWWWWWWWW')
  const overflow = await page.locator('.setup-scroll').evaluate((el) => el.scrollWidth - el.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
  for (const button of await page.getByRole('button', { name: /later|^4$|Start/ }).all()) {
    const box = (await button.boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width)
  }
})

test('two players have no stop-rule choice', async ({ page }) => {
  await open(page)
  await expect(page.getByRole('radiogroup')).toHaveCount(0)
  await page.getByRole('button', { name: '3', exact: true }).tap()
  await expect(page.getByRole('radiogroup')).toBeVisible()
})

for (const count of [2, 3, 4]) {
  test(`${count} players with long names fit without scrolling`, async ({ page }) => {
    const data = gameData(LONG.slice(0, count), [[0, 20, 3], [0, 20, 3], [0, 20, 3], [1, 25, 2]])
    data.prefs.turns = true // the widest control bar
    await open(page, data)
    const min = await expectFits(page)
    expect(min.w).toBeGreaterThanOrEqual(56)
    expect(min.h).toBeGreaterThanOrEqual(40)
    await expect(page.getByRole('button', { name: 'Undo' })).toBeInViewport()
  })
}

test('rapid taps all register and nothing zooms or scrolls', async ({ page }) => {
  await open(page, gameData(['Eric', 'Lily']))
  const box = (await cell(page, 0, 20).boundingBox())!
  for (let i = 0; i < 10; i++) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
  await expect(score(page, 0)).toHaveText('140')
  expect(await page.evaluate(() => [window.visualViewport!.scale, window.scrollY])).toEqual([1, 0])
  await expect(cell(page, 0, 20)).toHaveCSS('touch-action', 'manipulation')
})

test('multiplier applies once, undoes as one action, and has no treble bull', async ({ page }) => {
  await open(page, gameData(['Eric', 'Lily']))
  const triple = page.getByRole('button', { name: 'Triple' })
  await triple.tap()
  await expect(triple).toHaveAttribute('aria-pressed', 'true')
  await cell(page, 0, 25).tap()
  await expect(page.locator('.status')).toContainText('no treble bull')
  await cell(page, 0, 20).tap()
  await expect(triple).toHaveAttribute('aria-pressed', 'false')
  await expect(cell(page, 0, 20)).toHaveAccessibleName(/3 marks, can score/)
  await cell(page, 0, 19).tap()
  await expect(cell(page, 0, 19)).toHaveAccessibleName(/1 marks/)
  await page.getByRole('button', { name: 'Undo' }).tap()
  await page.getByRole('button', { name: 'Undo' }).tap()
  await expect(cell(page, 0, 20)).toHaveAccessibleName(/0 marks/)
  await page.getByRole('button', { name: 'Redo' }).tap()
  await expect(cell(page, 0, 20)).toHaveAccessibleName(/3 marks/)

  await triple.tap()
  await triple.tap() // cancel
  await cell(page, 1, 18).tap()
  await expect(cell(page, 1, 18)).toHaveAccessibleName(/1 marks/)
})

test('cutthroat points go to open opponents, and dead taps record nothing', async ({ page }) => {
  await open(page, gameData(['Eric', 'Michelle', 'Lily', 'Ryan'], [[0, 20, 3], [1, 20, 3]], { mode: 'cutthroat' }))
  await page.getByRole('button', { name: 'Triple' }).tap()
  await cell(page, 0, 20).tap()
  await expect(score(page, 0)).toHaveText('0')
  await expect(score(page, 1)).toHaveText('0')
  await expect(score(page, 2)).toHaveText('60')
  await expect(score(page, 3)).toHaveText('60')
  await expect(page.getByTestId('last-action')).toHaveText('Eric · 20 · Lily +60, Ryan +60')
})

test('second-closer rule marks the number as dead', async ({ page }) => {
  await open(page, gameData(['Eric', 'Michelle', 'Lily'], [[0, 20, 3], [1, 20, 3]], { stopRule: 'second' }))
  await expect(page.getByTestId('target-20')).toContainText('no pts')
  await cell(page, 0, 20).tap()
  await expect(page.locator('.status')).toContainText('No points left')
  await page.getByRole('button', { name: 'Undo' }).tap()
  await expect(page.getByTestId('target-20')).not.toContainText('no pts')
})

test('game and undo/redo history survive a reload', async ({ page }) => {
  await open(page, gameData(['Eric', 'Lily']))
  for (let i = 0; i < 5; i++) await cell(page, 0, 20).tap()
  await page.getByRole('button', { name: 'Undo' }).tap()
  await page.reload()
  await expect(score(page, 0)).toHaveText('20')
  await page.getByRole('button', { name: 'Redo' }).tap()
  await expect(score(page, 0)).toHaveText('40')
  await page.getByRole('button', { name: 'Undo' }).tap()
  await page.getByRole('button', { name: 'Undo' }).tap()
  await expect(score(page, 0)).toHaveText('0')
})

test('history entries can be removed and restored', async ({ page }) => {
  await open(page, gameData(['Eric', 'Lily'], [[0, 20, 3], [0, 20, 1], [1, 19, 1]]))
  await page.getByTestId('last-action').tap()
  await page.getByRole('button', { name: 'Remove entry 1' }).tap()
  await page.getByRole('button', { name: 'Done' }).tap()
  await expect(score(page, 0)).toHaveText('0')
  await page.getByRole('button', { name: 'Undo' }).tap()
  await expect(score(page, 0)).toHaveText('20')
})

test('abandoning an active game needs confirmation', async ({ page }) => {
  await open(page, gameData(['Eric', 'Lily'], [[0, 20]]))
  await page.getByRole('button', { name: 'Menu' }).tap()
  await page.getByRole('button', { name: 'New game' }).tap()
  await page.getByRole('button', { name: 'Keep playing' }).tap()
  await expect(cell(page, 0, 20)).toHaveAccessibleName(/1 marks/)
})

test('victory can be viewed, undone, and replayed with a rotated order', async ({ page }) => {
  await open(page, gameData(['Eric', 'Lily'], [...almostWon, [0, 25, 2]]))
  await cell(page, 0, 25).tap()
  const dialog = page.getByRole('dialog', { name: 'Eric wins' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'View board' }).tap()
  await expect(dialog).toHaveCount(0)
  await cell(page, 1, 20).tap()
  await expect(cell(page, 1, 20)).toHaveAccessibleName(/0 marks/)
  await page.getByRole('button', { name: /Results/ }).tap()
  await dialog.getByRole('button', { name: /Undo winning dart/ }).tap()
  await expect(dialog).toHaveCount(0)
  await cell(page, 0, 25).tap()
  await dialog.getByRole('button', { name: /Play again/ }).tap()
  await expect(page.getByTestId('head-0')).toContainText('Lily')
  await expect(score(page, 0)).toHaveText('0')
})

import { expect, test } from '@playwright/test'

test('loads and keeps score offline after the first visit', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(async () => void (await navigator.serviceWorker.ready))
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button', { name: 'Start game' }).click()
  await page.getByTestId('cell-0-20').click()
  await page.reload()
  await expect(page.getByTestId('cell-0-20')).toHaveAccessibleName(/1 marks/)
  // load() fetches the face if the page has not needed it yet, and rejects if it cannot be fetched.
  expect(await page.evaluate(async () => (await document.fonts.load('700 20px Fraunces')).length)).toBeGreaterThan(0)
})

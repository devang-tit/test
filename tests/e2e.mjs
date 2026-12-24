// Requires a running development server, Chrome and an isolated test household.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const baseURL = process.env.TEST_URL || 'http://localhost:3000'
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
)
const live = !!process.env.TEST_MEMBER_EMAIL
async function session(role, width) {
  const context = await browser.newContext({ baseURL, viewport: { width, height: 860 } })
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  await page.goto(live ? '/dashboard' : '/demo/' + role.toLowerCase())
  if (live) {
    await page.getByLabel('Email').fill(process.env['TEST_' + role + '_EMAIL'])
    await page.getByLabel('Password').fill(process.env['TEST_' + role + '_PASSWORD'])
    await page.getByRole('button', { name: 'Sign in' }).click()
    await page.getByText('Live', { exact: true }).waitFor({ state: 'attached' })
  }
  await page.locator(role === 'OWNER' ? '.metrics' : '.personal-home').waitFor()
  return page
}
const numeric = async (p) =>
  Number((await p.locator('.metric2 .number').innerText()).replace(/[^0-9.]/g, ''))
try {
  const owner = await session('OWNER', 1366)
  const mobile = await session('MEMBER', 390)
  if (!live) {
    const viewer = await session('VIEWER', 360)
    await viewer.getByText('Viewer', { exact: true }).waitFor()
    assert.equal(await viewer.locator('.new-entry').count(), 0)
    await viewer.locator('.phone-nav').getByText('History').click()
    await viewer.locator('.filters').waitFor()
    assert.equal(await viewer.locator('.ledger input[type=checkbox]').count(), 0)
    assert.equal(await viewer.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  }
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  await owner.waitForTimeout(600)
  const before = await numeric(owner)
  const title = 'Test groceries ' + Date.now()
  await mobile.getByRole('button', { name: 'Quick actions' }).click()
  await mobile.locator('dialog').getByText('Add Expense', { exact: true }).click()
  await mobile.locator('dialog input[name=amount]').fill('500')
  await mobile.locator('dialog input[name=name]').fill(title)
  await mobile.locator('dialog').getByRole('button', { name: 'Save', exact: true }).click()
  await mobile.locator('dialog').waitFor({ state: 'hidden' })
  await owner
    .locator('.txline')
    .getByText(title, { exact: true })
    .waitFor({ timeout: live ? 8000 : 15000 })
  await owner.waitForTimeout(600)
  assert.equal(await numeric(owner), before + 500)
  await mobile.getByText(title, { exact: true }).click()
  await mobile.getByRole('button', { name: 'Edit', exact: true }).click()
  await mobile.locator('dialog input[name=amount]').fill('550')
  await mobile.locator('dialog').getByRole('button', { name: 'Save', exact: true }).click()
  await mobile.locator('dialog').waitFor({ state: 'hidden' })
  await owner.waitForFunction(
    (n) => Number(document.querySelector('.metric2 .number').textContent.replace(/[^0-9.]/g, '')) === n,
    before + 550,
  )
  await owner.context().setOffline(true)
  mobile.once('dialog', (d) => d.accept())
  await mobile.getByRole('button', { name: 'Delete', exact: true }).click()
  await mobile.waitForURL('**/transactions')
  await owner.context().setOffline(false)
  await owner.locator('.txline').getByText(title, { exact: true }).waitFor({ state: 'hidden' })
  await owner.waitForTimeout(600)
  assert.equal(await numeric(owner), before)
  await mobile.getByRole('button', { name: 'Toggle theme' }).click()
  await mobile.locator('.app.dark').waitFor()
  await mobile.goto('/settings')
  await mobile.getByLabel('Language').selectOption('hi')
  await mobile.getByText('भाषा', { exact: false }).first().waitFor()
  await mobile.locator('select').first().selectOption('en')
  await mobile.getByLabel('Language').waitFor()
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  console.log('Two-session workflow passed')
} finally {
  await browser.close()
}

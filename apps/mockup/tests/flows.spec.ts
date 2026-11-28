import { expect, test, type Page } from '@playwright/test'

async function viewAs(page: Page, first: string) {
  await page.getByRole('combobox', { name: 'Viewing as' }).click()
  await page.getByRole('option', { name: new RegExp(`^${first}`) }).click()
}

test.beforeEach(async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
})

test('registry lists the team and filters by skill', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Team')
  await expect(page.getByRole('listitem').filter({ has: page.getByRole('button', { name: /Open profile/ }) })).toHaveCount(10)
  await page.getByLabel('Search clinicians').fill('EMDR')
  await expect(page.getByText(/^2\/10/)).toBeVisible()
})

test('registry filters by several skills (all / any)', async ({ page }) => {
  const pick = async (name: string) => {
    await page.getByRole('button', { name: /^(Skills|Add)$/ }).click()
    await page.getByRole('button', { name, exact: true }).click()
    await page.keyboard.press('Escape')
  }
  await pick('Trauma & PTSD')
  await pick('EMDR')
  await expect(page.getByText(/^2\/10/)).toBeVisible() // Daniel, Lena
  await page.getByRole('radio', { name: 'Any' }).click()
  await expect(page.getByText(/^4\/10/)).toBeVisible() // + Maya, Hannah
  await expect(page.getByRole('button', { name: /Open profile/ }).first()).toContainText('Daniel Ashford')
})

test('registry: propose a transfer to a filtered colleague, form prefilled', async ({ page }) => {
  await page.getByRole('button', { name: 'Skills', exact: true }).click()
  await page.getByRole('button', { name: 'Trauma & PTSD', exact: true }).click()
  await page.getByRole('button', { name: 'EMDR', exact: true }).click()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Propose a transfer to Daniel Ashford' }).click()
  await expect(page).toHaveURL(/#\/new/)
  await expect(page.getByRole('checkbox', { name: 'Ask Daniel Ashford' })).toBeChecked()
  const form = page.locator('form')
  await expect(form.getByText('Trauma & PTSD')).toBeVisible()
  await expect(form.getByText('EMDR')).toBeVisible()
  await page.getByRole('textbox', { name: 'Client' }).fill('R.T.')
  await page.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(page).toHaveURL(/#\/transfers/)
})

test('a clinician edits their own profile from the header', async ({ page }) => {
  await page.getByRole('button', { name: 'Edit my profile' }).click()
  const editor = page.getByRole('dialog', { name: 'Edit your profile' })
  await editor.getByLabel('Title').fill('Senior therapist')
  await editor.getByRole('radio', { name: 'In person' }).click()
  await editor.getByRole('switch', { name: 'Has capacity' }).click()
  await editor.getByLabel('Find a skill').fill('Grief')
  await editor.getByRole('radiogroup', { name: 'Grief & loss level' }).getByRole('radio', { name: 'Trained' }).click()
  await editor.getByRole('button', { name: 'Save' }).click()
  await page.getByRole('button', { name: /Kenji Watanabe.*Open profile/ }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByText('Senior therapist', { exact: false })).toBeVisible()
  await expect(sheet.getByText('Grief & loss')).toBeVisible()
  await expect(sheet.getByText('Has capacity')).toBeVisible()
  await expect(sheet.getByText('Telehealth')).toHaveCount(0)
  // Profiles opened from the registry are read-only.
  await expect(sheet.getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0)
})

test('full transfer: request, decline cascades, accept, complete', async ({ page }) => {
  await page.goto('./#/new')
  await page.getByRole('button', { name: 'Eating disorder + body image' }).click()
  await page.getByRole('textbox', { name: 'Client' }).fill('Q.Z.')
  // Kenji is telehealth-only, but the client can come in; Priya should rank first.
  const first = page.locator('section[aria-labelledby=cands] > ul > li').first()
  await expect(first).toContainText('Priya Raman')
  await page.getByRole('checkbox', { name: 'Ask Priya Raman' }).check()
  await page.getByRole('checkbox', { name: 'Ask Lena Haddad' }).check()
  await page.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(page).toHaveURL(/#\/transfers/)

  await viewAs(page, 'Priya')
  const card = page.locator('article').filter({ hasText: 'Q.Z.' })
  await card.getByRole('button', { name: 'Decline' }).click()
  await card.getByLabel('Note for the requester').fill('At capacity')
  await card.getByRole('button', { name: 'Decline' }).click()
  await expect(page.locator('article').filter({ hasText: 'Q.Z.' })).toHaveCount(0)

  await viewAs(page, 'Lena')
  await page.locator('article').filter({ hasText: 'Q.Z.' }).getByRole('button', { name: 'Accept' }).click()

  await viewAs(page, 'Kenji')
  await page.getByRole('button', { name: /^Q\.Z\./ }).click()
  await page.getByRole('button', { name: 'Complete handoff' }).click()
  await expect(page.getByRole('dialog')).toContainText('Lena')
})

test('theme toggle switches and persists', async ({ page }) => {
  const html = page.locator('html')
  const wasDark = await html.evaluate((el) => el.classList.contains('dark'))
  await page.getByRole('button', { name: /Switch to (dark|light) mode/ }).click()
  await expect(html).toHaveClass(wasDark ? /^(?!.*dark)/ : /dark/)
  await page.reload()
  expect(await html.evaluate((el) => el.classList.contains('dark'))).toBe(!wasDark)
})

test('opening a handoff or done transfer does not pop a skill tooltip', async ({ page }) => {
  await page.goto('./#/transfers')
  for (const ref of [/^J\.T\./, /^A\. & S\./]) {
    await page.getByRole('button', { name: ref }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.waitForTimeout(600)
    await expect(page.getByRole('tooltip')).toHaveCount(0)
    await page.keyboard.press('Escape')
  }
})

import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

for (const theme of ['light', 'dark'] as const) {
  for (const route of ['registry', 'new', 'transfers', 'coverage']) {
    test(`no axe violations: ${route} (${theme})`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem('mockup-theme', t), theme)
      await page.goto(`./#/${route}`)
      if (route === 'new') await page.getByRole('button', { name: 'Trauma, body-centered' }).click()
      if (route === 'transfers') {
        await page.getByRole('combobox', { name: 'Viewing as' }).click()
        await page.getByRole('option', { name: /^Lena/ }).click()
      }
      await page.waitForTimeout(700) // let entrance animations settle before measuring contrast
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
      const summary = results.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)
      expect(summary).toEqual([])
    })
  }
}

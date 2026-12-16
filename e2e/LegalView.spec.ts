/** 隱私權政策與服務條款的端對端測試：用正體中文打開隱私權政策與服務條款，標題、開頭與每一段都有字，聯絡的地方與修改的日期代進字裡，按了目錄捲到那一段、停在頁首下面，網站的連結換到那一頁、回到最上面 */

import { expect, test } from '@playwright/test'

test.use({ locale: 'zh-TW' })

test.describe('LegalView', () => {
  test('打開隱私權政策 → 標題、開頭與每一段的小標與內文，聯絡的那一段寫回報問題的那一頁，最上面寫修改的日期', async ({
    page,
  }) => {
    await page.goto('/privacy')
    await expect(
      page.getByRole('heading', { exact: true, level: 1, name: '隱私權政策' }),
    ).toBeVisible()
    await expect(page.locator('main p').first()).not.toBeEmpty()

    // 每一段：小標與內文
    const sections = await page.locator('section[data-key]').all()
    expect(sections.length).toBeGreaterThan(1)
    for (const section of sections) {
      await expect(section.locator('h2')).not.toBeEmpty()
      await expect(section.locator('p, li').first()).not.toBeEmpty()
    }
    await expect(page.locator('section[data-key="contact"]')).toContainText(/https:\/\/github\.com\/\S+\/issues/)
    await expect(page.locator('main')).toContainText(/最近一次修改：\d{4}\/\d{2}\/\d{2}/)
  })

  test('按了最下面的服務條款與上面的名稱 → 換到服務條款、再回到主頁', async ({ page }) => {
    await page.goto('/privacy')
    await page.locator('footer').getByRole('link', { exact: true, name: '服務條款' }).click()
    await expect(page).toHaveURL(/\/terms$/)
    await expect(
      page.getByRole('heading', { exact: true, level: 1, name: '服務條款' }),
    ).toBeVisible()
    await page.getByRole('banner').getByRole('link').first().click()
    // 主頁用到時才載入：開發伺服器第一次編譯主頁與場景要比預設的等待久
    await expect(page).toHaveURL(/\/$/, { timeout: 60_000 })
  })

  test('打開服務條款 → 標題、開頭與每一段的小標與內文，修改的那一段寫日期，聯絡的那一段寫回報問題的那一頁', async ({
    page,
  }) => {
    await page.goto('/terms')
    await expect(
      page.getByRole('heading', { exact: true, level: 1, name: '服務條款' }),
    ).toBeVisible()
    await expect(page.locator('main p').first()).toContainText('Hoya 記帳')

    // 每一段：小標與內文
    const sections = await page.locator('section[data-key]').all()
    expect(sections.length).toBeGreaterThan(1)
    for (const section of sections) {
      await expect(section.locator('h2')).not.toBeEmpty()
      await expect(section.locator('p, li').first()).not.toBeEmpty()
    }
    expect(await page.locator('section[data-key="disclaimer"] p').count()).toBeGreaterThan(1)
    await expect(page.locator('section[data-key="changes"]')).toContainText(
      /西元 \d{4} 年 \d{2} 月 \d{2} 日/,
    )
    await expect(page.locator('section[data-key="contact"]')).toContainText(/https:\/\/github\.com\/\S+\/issues/)
  })

  test('捲到最下面按了隱私權政策 → 換到隱私權政策、回到最上面', async ({ page }) => {
    await page.setViewportSize({ height: 844, width: 390 })
    await page.goto('/terms')
    const link = page.locator('footer').getByRole('link', { exact: true, name: '隱私權政策' })
    await link.scrollIntoViewIfNeeded()
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0)
    await link.click()
    await expect(page).toHaveURL(/\/privacy$/)
    await expect(
      page.getByRole('heading', { exact: true, level: 1, name: '隱私權政策' }),
    ).toBeVisible()
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  })

  test('按了目錄的一段 → 網址帶著那一段，捲到那一段、上緣停在它的捲動外距，在頁首的下面', async ({
    page,
  }) => {
    await page.goto('/privacy')
    await page
      .getByRole('navigation', { name: '目錄' })
      .getByRole('link', { name: '七、第三方服務' })
      .click()
    await expect(page).toHaveURL(/\/privacy#thirdParty$/)
    const section = page.locator('section[data-key="thirdParty"]')
    const margin = await section.evaluate((el) => parseFloat(getComputedStyle(el).scrollMarginTop))
    await expect
      .poll(async () => Math.round((await section.boundingBox())?.y ?? 0))
      .toBe(Math.round(margin))
    const header = await page.getByRole('banner').boundingBox()
    expect(margin).toBeGreaterThan((header?.y ?? 0) + (header?.height ?? 0))
  })
})

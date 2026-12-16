/** 主頁的端對端測試：用正體中文打開主頁，大標題、介紹、連到應用程式的開始使用與看看怎麼用，展示的每一列有不能操作的畫面，看看怎麼用捲到展示，手機的寬沒有橫向捲動，網站的連結換到那一頁；本裝置沒有存過帳本時選了語言只換這一次 */

import { expect, test } from '@playwright/test'

test.use({ locale: 'zh-TW' })

test.describe('HomeView', () => {
  test('打開主頁 → 大標題、介紹、開始使用與看看怎麼用，展示的每一列有不能操作的畫面', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(
      page.getByRole('heading', {
        exact: true,
        level: 1,
        name: '記錄每一分，規劃每一步',
      }),
    ).toBeVisible()
    await expect(page.locator('[data-hero] p').first()).toContainText('淨值')
    const hero = page.locator('[data-hero]')
    await expect(hero.getByRole('link', { exact: true, name: '開始使用' })).toHaveAttribute(
      'href',
      '/app',
    )
    await expect(hero.getByRole('button', { exact: true, name: '看看怎麼用' })).toBeVisible()

    // 展示的每一列：小標有字，畫面不能操作也不讀出來
    const rows = await page.locator('[data-showcase] article[data-key]').all()
    expect(rows.length).toBeGreaterThan(1)
    for (const row of rows) {
      await expect(row.locator('h3').first()).not.toBeEmpty()
      await expect(row.locator('[inert]')).toHaveAttribute('aria-hidden', 'true')
    }
  })

  test('手機上按了看看怎麼用 → 展示那一段捲到最上面，整頁沒有橫向捲動', async ({ page }) => {
    await page.setViewportSize({ height: 844, width: 390 })
    await page.goto('/')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    await page.getByRole('button', { name: '看看怎麼用' }).click()
    const showcase = page.locator('[data-showcase]')
    await expect.poll(async () => (await showcase.boundingBox())?.y).toBeLessThan(40)
    await expect(
      showcase.getByRole('heading', { exact: true, name: '一個應用程式，看清你的錢' }),
    ).toBeInViewport()
  })

  test('按了最下面的隱私權政策與服務條款 → 換到那一頁', async ({ page }) => {
    await page.goto('/')
    const footer = page.locator('footer')
    await footer.getByRole('link', { exact: true, name: '隱私權政策' }).click()
    await expect(page).toHaveURL(/\/privacy$/)
    await footer.getByRole('link', { exact: true, name: '服務條款' }).click()
    await expect(page).toHaveURL(/\/terms$/)
    await page.getByRole('banner').getByRole('link').first().click()
    await expect(page).toHaveURL(/\/$/)
  })

  test('本裝置沒有存過帳本時選了 English → 網站換成英文；重新整理 → 照瀏覽器偏好的語言', async ({
    page,
  }) => {
    await page.goto('/')
    await page.getByRole('banner').locator('[data-ui="select"]').click()
    await page.getByRole('menuitem', { name: 'English' }).click()
    const title = page.getByRole('heading', { level: 1 })
    await expect(title).toHaveText('Track Every Cent, Plan Every Step')
    await page.reload()
    await expect(title).toHaveText('記錄每一分，規劃每一步')
  })
})

/** 應用程式的端對端測試：用正體中文打開，新的帳先打開開始使用；關掉之後在島嶼那一頁，按導覽換到科目、面板寫淨值，再重新整理時接著用、在島嶼那一頁；滑過只有圖示的按鈕出現它的提示，移開時收起；百科的一頁編號一步一步出現，走完再按才翻頁；Esc 一次關掉最上面的一層，下拉選單開著時只收起選單，焦點在輸入框裡也一樣，打完才送的一格按 Esc 收回打的字；打開的一層留住焦點，關掉時焦點回到打開它的那一顆；規則的表單有參數時，月曆對著起的那一格、日期點得到；匯出下載整份帳本，匯入讀出選到的檔；設定的語言選了 English 時整個應用程式換成英文，網站也照本裝置那一筆；應用程式打開之後回到網站換語言，再回到應用程式時仍是那一種語言，應用程式存檔之後本裝置那一筆仍是那一種語言；設定裡刪除所有資料之後回到第一次打開的樣子，重新整理也是 */

import { expect, type Locator, type Page, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test.use({ locale: 'zh-TW' })

/**
 * 打開應用程式：外面的網路一律中止，新的帳先打開開始使用，游標放在應用程式上按 Esc 關掉它。
 * @param page 頁面
 * @param viaSite 由網站的主頁按開始使用進來，整個分頁沒有重新載入
 */
async function openApp(page: Page, viaSite = false): Promise<void> {
  // 不連外面的網路：資料源的請求一律不送出
  await page.route(
    (url) => !['localhost', '127.0.0.1'].includes(url.hostname),
    (route) => route.abort(),
  )
  if (viaSite) {
    await page.goto('/')
    await page.getByRole('banner').getByRole('link', { exact: true, name: '開始使用' }).click()
  } else await page.goto('/app')
  const guide = page.locator('[data-open] [data-page="guide"]')
  await expect(guide).toBeVisible({ timeout: 30_000 })

  // 快捷鍵在游標放在應用程式上時作用：Esc 關掉開始使用
  await page.mouse.move(640, 360)
  await page.keyboard.press('Escape')
  await expect(guide).toHaveCount(0)
}

/**
 * 本裝置那一筆裡由外往內照每一個鍵取到的值。
 * @param page 頁面
 * @param keys 每一層的鍵
 * @returns 值，沒有存過或路上沒有時是沒有
 */
async function saved(page: Page, ...keys: string[]): Promise<unknown> {
  return page.evaluate(
    (path) =>
      new Promise<unknown>((resolve) => {
        const opened = indexedDB.open('hoya-money')
        opened.onerror = () => resolve(undefined)
        opened.onsuccess = () => {
          const read = opened.result.transaction('device').objectStore('device').get('record')
          read.onsuccess = () => {
            let value: unknown = read.result
            for (const key of path)
              value =
                typeof value === 'object' && value !== null ? Reflect.get(value, key) : undefined
            resolve(value)
          }
        }
      }),
    keys,
  )
}

/**
 * 彈出的一層和它對著的那一格上下的距離：在那一格下面時量上緣，翻到上面時量下緣。
 * @param pop 彈出來的那一塊
 * @param cell 那一格
 * @returns 距離的像素，量不到時是無限大
 */
async function gapOf(pop: Locator, cell: Locator): Promise<number> {
  const [a, b] = await Promise.all([pop.boundingBox(), cell.boundingBox()])
  if (!a || !b) return Number.POSITIVE_INFINITY
  return Math.min(Math.abs(a.y - b.y - b.height), Math.abs(a.y + a.height - b.y))
}

/**
 * 打開新增規則的表單：導覽換到規則，按新增規則。
 * @param page 頁面
 * @returns 規則的表單
 */
async function openRuleForm(page: Page): Promise<Locator> {
  await page
    .locator('[data-ui="navbar"]')
    .getByRole('button', { exact: true, name: '規則' })
    .click()
  await page.locator('main [data-page="rules"] [data-key="new"]').first().click()
  const form = page.locator('[data-open] [data-page="ruleForm"]')
  await expect(form).toBeVisible()
  return form
}

test.describe('AppView', () => {
  test('打開 → 開始使用；關掉、換到科目 → 科目的面板寫淨值；重新整理 → 不再打開開始使用', async ({
    page,
  }) => {
    await openApp(page)

    // 導覽換到科目：面板寫帳戶那一邊與淨值
    await page.locator('[data-ui="navbar"] [data-ui="nav-item"]').nth(3).click()
    const panel = page.locator('main [data-page="nodes"]')
    await expect(panel).toContainText('淨值')

    // 等本裝置存好那一筆，重新整理之後接著用
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            new Promise<boolean>((resolve) => {
              const opened = indexedDB.open('hoya-money')
              opened.onerror = () => resolve(false)
              opened.onsuccess = () => {
                const read = opened.result.transaction('device').objectStore('device').get('record')
                read.onsuccess = () => {
                  const value: unknown = read.result
                  resolve(typeof value === 'object' && value !== null && 'copy' in value)
                }
              }
            }),
        ),
      )
      .toBe(true)
    await page.reload()
    await expect(page.locator('[data-ui="navbar"]')).toBeVisible({ timeout: 30_000 })
    await expect(page.locator('[data-open] [data-page="guide"]')).toHaveCount(0)
  })

  test('滑過導覽只有圖示的科目 → 出現提示框寫它的名稱；移到島上 → 收起', async ({ page }) => {
    await openApp(page)
    const tip = page.getByRole('tooltip')
    await page
      .locator('[data-ui="navbar"]')
      .getByRole('button', { exact: true, name: '科目' })
      .hover()
    await expect(tip).toBeVisible()
    await expect(tip).toContainText('科目')
    await page.mouse.move(640, 360)
    await expect(tip).toBeHidden()
  })

  test('百科 → 進頁只看得到編號 1，按兩次下一步看得到 3，再按一次翻到下一頁', async ({ page }) => {
    await openApp(page)

    // 按 ? 打開百科：第一頁只有編號 1
    await page.keyboard.press('?')
    const book = page.locator('[data-ui="book"]')
    const marks = book.locator('[data-mark]')
    await expect(marks).toHaveText(['1'])

    // 按兩次下一步：看得到 1、2、3，按鈕換成下一頁
    const next = book.getByRole('button', { name: /^(下一步|下一頁)$/ })
    await next.click()
    await next.click()
    await expect(marks).toHaveText(['1', '2', '3'])
    await expect(next).toHaveText('下一頁')

    // 再按一次：翻到這一個主題的第二頁，又從編號 1 開始
    await next.click()
    await expect(book.getByText('第 2 / 2 頁')).toBeVisible()
    await expect(marks).toHaveText(['1'])
  })

  test('記帳單開著月曆或數字鍵盤時按 Esc → 只收起彈出的一層，記帳單與打好的數字留著；再按一次 → 關掉記帳單', async ({
    page,
  }) => {
    await openApp(page)
    const sheet = page.locator('[data-open] [data-page="sheet"]')
    const pop = page.locator('[data-open] [data-ui="pop"]')

    // 按 N 打開記帳單，按日期打開月曆：Esc 只收起月曆
    await page.keyboard.press('n')
    await sheet.locator('[data-key="day"]').click()
    await expect(pop).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(pop).toHaveCount(0)
    await expect(sheet).toBeVisible()

    // 選了從哪裡來才有金額：按金額打開數字鍵盤打 12，Esc 只收起數字鍵盤，金額留著
    await sheet.locator('[data-key="from"]').click()
    await page.locator('[data-open] [data-key="assets"]').click()
    await sheet.locator('[data-key="amount"]').click()
    await expect(pop).toBeVisible()
    await page.keyboard.type('12')
    await page.keyboard.press('Escape')
    await expect(pop).toHaveCount(0)
    await expect(sheet.locator('[data-key="amount"]')).toHaveText('12', { useInnerText: true })

    // 沒有彈出的一層：Esc 關掉記帳單
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
  })

  test('焦點在輸入框裡按 Esc → 關掉最上面的一層；打完才送的參數名稱按 Esc → 收回打的字，參數沒有加進去', async ({
    page,
  }) => {
    await openApp(page)
    const form = await openRuleForm(page)
    const pop = page.locator('[data-open] [data-ui="pop"]')

    // 新增參數：名稱打了 amt 按 Esc，收起彈出的一層，參數的清單裡沒有 amt
    await form.locator('[data-key="addVar"]').click()
    await pop.locator('input').fill('amt')
    await pop.locator('input').press('Escape')
    await expect(pop).toHaveCount(0)
    await expect(form).toBeVisible()
    await expect(form.getByText('amt', { exact: true })).toHaveCount(0)

    // 規則的名稱打了字按 Esc：關掉表單
    await form.locator('[data-key="name"] input').fill('房租')
    await form.locator('[data-key="name"] input').press('Escape')
    await expect(form).toHaveCount(0)
  })

  test('打開視窗或百科的書 → 焦點移進那一層，Tab 停在那一層裡，後面的島與 HUD 不能聚焦也不能點；關掉 → 焦點回到打開它的那一顆', async ({
    page,
  }) => {
    await openApp(page)
    const add = page.locator('[data-ui="navbar"] [data-key="new"]')
    const behind = page.locator('[data-hud], [data-island]')

    // 按導覽的記一筆打開記帳單：焦點在視窗裡，後面的島與 HUD 帶 inert
    await add.click()
    await expect(page.locator('[data-open] [data-page="sheet"]')).toBeVisible()
    await expect(page.locator('[data-open] :focus')).toHaveCount(1)
    for (const layer of await behind.all()) await expect(layer).toHaveAttribute('inert', '')

    // 一直按 Tab：焦點留在視窗裡
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press('Tab')
      await expect(behind.locator(':focus')).toHaveCount(0)
    }

    // Esc 關掉：焦點回到記一筆，後面的島與 HUD 可以操作
    await page.keyboard.press('Escape')
    await expect(page.locator('[data-open]')).toHaveCount(0)
    await expect(add).toBeFocused()
    for (const layer of await behind.all()) await expect(layer).not.toHaveAttribute('inert')

    // 按 ? 打開百科的書：焦點在書裡，關掉時回到記一筆
    await page.keyboard.press('?')
    await expect(page.locator('[data-ui="book"] :focus')).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(page.locator('[data-ui="book"]')).toHaveCount(0)
    await expect(add).toBeFocused()
  })

  test('規則的表單有參數時按起 → 月曆對著那一格出現，點得到日期，起換成那一天', async ({
    page,
  }) => {
    await page.setViewportSize({ height: 900, width: 1440 })
    await openApp(page)
    const form = await openRuleForm(page)
    const pop = page.locator('[data-open] [data-ui="pop"]')

    // 從資產到支出，加一個參數 amt
    await form.locator('[data-key="from"]').click()
    await page.locator('[data-open] [data-key="assets"]').click()
    await form.locator('[data-key="to"]').click()
    await page.locator('[data-open] [data-key="expense"]').click()
    await form.locator('[data-key="addVar"]').click()
    await pop.locator('input').fill('amt')
    await pop.getByRole('button', { exact: true, name: '完成' }).click()

    // 金額打 amt
    await form.locator('[data-key="amount"]').first().click()
    await pop.getByRole('button', { exact: true, name: 'amt' }).click()
    await pop.getByRole('button', { exact: true, name: '完成' }).click()
    await expect(pop).toHaveCount(0)

    // 按起：月曆對著起的那一格，日期點得到，選了之後月曆收起、起換成那一天
    const since = form.locator('[data-key="since"]')
    await since.click()
    await expect.poll(() => gapOf(pop.locator('dialog'), since)).toBeLessThan(16)
    const day = pop.locator('[data-day]').first()
    const picked = (await day.getAttribute('data-day')) ?? ''
    await day.click({ timeout: 10_000 })
    await expect(pop).toHaveCount(0)
    await expect(since).toContainText(picked.replaceAll('-', '/'))
  })

  test('儲存的地方的視窗開著下拉選單時按 Esc → 只收起選單，焦點回到選單的按鈕；再按一次 → 關掉視窗', async ({
    page,
  }) => {
    await openApp(page)

    // 按 S 換到同步與備份，打開儲存的地方
    await page.keyboard.press('s')
    await page.locator('main [data-page="sync"] [data-key="target"]').click()
    const dialog = page.locator('[data-open] [data-page="storageForm"]')
    await expect(dialog).toBeVisible()

    // 打開下拉選單：Esc 只收起選單，視窗留著，焦點在選單的按鈕
    const select = dialog.locator('[data-ui="select"]').first()
    const menu = dialog.locator('[data-ui="menu"]').first()
    await select.click()
    await expect(menu).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
    await expect(dialog).toBeVisible()
    await expect(select).toBeFocused()

    // 選單收著：Esc 關掉視窗
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
  })

  test('匯出與匯入按下載檔案 → 下載整份帳本；換到匯入按選擇檔案 → 打開檔案選擇器，選了剛下載的檔列出它的檔名', async ({
    page,
  }) => {
    await page.setViewportSize({ height: 900, width: 1440 })
    await openApp(page)
    await page.keyboard.press('S')
    await page.locator('main [data-page="sync"] [data-key="transfer"]').click()
    const dialog = page.locator('[data-open] [data-page="transfer"]')

    // 匯出：下載的檔是整份帳本
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      dialog.getByRole('button', { exact: true, name: '下載檔案' }).click(),
    ])
    const saved = await download.path()
    expect(download.suggestedFilename()).toBe('hoya-money.json')

    // 匯入：選剛才下載的那個檔
    await page.locator('main [data-page="sync"] [data-key="transfer"]').click()
    await dialog
      .locator('[data-key="side"]')
      .getByRole('button', { exact: true, name: '匯入' })
      .click()
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      dialog.getByRole('button', { exact: true, name: '選擇檔案' }).click(),
    ])
    await chooser.setFiles({
      buffer: await readFile(saved),
      mimeType: 'application/json',
      name: download.suggestedFilename(),
    })
    await expect(dialog).toContainText('hoya-money.json')
  })

  test('設定的語言選 English → 整個應用程式換成英文；打開主頁 → 網站照本裝置那一筆也是英文', async ({
    page,
  }) => {
    await openApp(page)

    // 按逗號換到設定，語言選 English：導覽換成英文
    await page.keyboard.press(',')
    await page
      .locator('main [data-page="settings"]')
      .getByRole('button', { exact: true, name: 'English' })
      .click()
    await expect(
      page.locator('[data-ui="navbar"]').getByRole('button', { exact: true, name: 'Accounts' }),
    ).toBeVisible()

    // 等本裝置存好選的語系，打開主頁：網站也是英文
    await expect.poll(() => saved(page, 'copy', 'file', 'state', 'screen', 'locale')).toBe('en')
    await page.goto('/')
    await expect(
      page.getByRole('heading', {
        exact: true,
        level: 1,
        name: 'Track Every Cent, Plan Every Step',
      }),
    ).toBeVisible({ timeout: 60_000 })
  })

  test('由網站進入應用程式、回到網站選 English、再回到應用程式 → 應用程式是英文，存檔之後本裝置那一筆仍是英文', async ({
    page,
  }) => {
    await openApp(page, true)

    // 回到網站：整個分頁沒有重新載入，語言選 English
    await page.goBack()
    await expect(page).toHaveURL(/\/$/)
    await page.getByRole('banner').locator('[data-ui="select"]').click()
    await page.getByRole('menuitem', { name: 'English' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Track Every Cent, Plan Every Step',
    )

    // 回到應用程式：導覽是英文
    await page.goForward()
    await expect(page).toHaveURL(/\/app$/)
    await expect(
      page.locator('[data-ui="navbar"]').getByRole('button', { exact: true, name: 'Accounts' }),
    ).toBeVisible({ timeout: 30_000 })

    // 應用程式自己存一次：設定的表面換成海圖紙，存好之後語系仍是 English
    await page.keyboard.press(',')
    await page
      .locator('main [data-page="settings"]')
      .getByRole('button', { name: /Chart paper$/ })
      .click()
    await expect.poll(() => saved(page, 'copy', 'file', 'state', 'screen', 'surface')).toBe('paper')
    expect(await saved(page, 'copy', 'file', 'state', 'screen', 'locale')).toBe('en')
  })

  test('設定裡刪除所有資料 → 確認的視窗寫外面的檔要自己刪除，按全部刪除回到第一次打開的開始使用；重新整理 → 仍是第一次打開的樣子', async ({
    page,
  }) => {
    await openApp(page)
    await expect.poll(() => saved(page, 'copy', 'file', 'ledger', 'unit')).toBe('TWD')

    // 按逗號換到設定，往下捲到畫出這一本帳、展開它，再捲到畫出最後一段，按刪除所有資料：危險的確認視窗
    await page.keyboard.press(',')
    const settings = page.locator('main [data-page="settings"]')
    const ledger = settings.getByRole('button', { exact: true, name: '這一本帳' })
    const erase = settings.locator('[data-key="erase"]')
    await expect(async () => {
      await settings.locator('[data-key]').last().scrollIntoViewIfNeeded()
      await expect(ledger).toBeVisible({ timeout: 1000 })
    }).toPass()
    await ledger.click()
    await expect(async () => {
      await settings.locator('[data-key]').last().scrollIntoViewIfNeeded()
      await expect(erase).toBeVisible({ timeout: 1000 })
    }).toPass()
    await erase.click()
    const dialog = page.locator('[data-open] [data-page="erase"]')
    await expect(dialog).toContainText('GitHub、Google 雲端硬碟或本機資料夾')
    await dialog.getByRole('button', { exact: true, name: '全部刪除' }).click()

    // 回到第一次打開的樣子：先打開開始使用
    const guide = page.locator('[data-open] [data-page="guide"]')
    await expect(guide).toBeVisible()

    // 重新整理：本裝置什麼都沒有存，和第一次打開相同
    await page.reload()
    await expect(guide).toBeVisible({ timeout: 30_000 })
  })
})

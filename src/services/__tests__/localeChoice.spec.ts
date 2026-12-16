/** localeChoice.ts 的測試：本裝置那一筆的畫面的選擇選了語系時讀得回來，沒有存過、沒有選過或選了不支援的值時沒有；選了語系時寫進那一筆的檔案的狀態，其餘不動，還沒有存過帳本時不寫 */

import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'

import type { WorldState } from '@/types/world'

import { lensLedger } from '@/__fixtures__/smallLedger'
import { fileOf } from '@/utils/file/saveFile'

import { loadDevice, saveDevice } from '../deviceStore'
import { loadLocale, saveLocale } from '../localeChoice'

/** 本機的那一份：狀態選了海圖紙 */
const COPY = {
  file: fileOf(lensLedger(), { screen: { surface: 'paper' } }, [], '手機'),
  synced: 'abc',
}

describe('localeChoice.ts', () => {
  // 每一個測試之前那一筆寫回空的
  beforeEach(async () => {
    await saveDevice({ secrets: {} })
  })

  describe('loadLocale', () => {
    it('沒有本機的那一份、沒有選過語系、選了不支援的值 → 沒有；選了简体中文 → 简体中文', async () => {
      const chosen = async (screen: WorldState['screen']): Promise<unknown> => {
        await saveDevice({
          copy: { ...COPY, file: { ...COPY.file, state: { screen } } },
          secrets: {},
        })
        return loadLocale()
      }
      expect([
        await loadLocale(),
        await chosen({}),
        await chosen(JSON.parse('{ "locale": "fr" }')),
        await chosen({ locale: 'zh-CN' }),
      ]).toEqual([undefined, undefined, undefined, 'zh-CN'])
    })
  })

  describe('saveLocale', () => {
    it('存過帳本 → 語系寫進那一筆的畫面的選擇，其餘的選擇、帳本與憑證不動；還沒有存過帳本 → 不寫', async () => {
      await saveLocale('en')
      const bare = await loadDevice()
      await saveDevice({ copy: COPY, secrets: { github: 'ghp_x' } })
      await saveLocale('en')
      const saved = await loadDevice()
      expect([
        bare,
        saved.copy?.file.state.screen,
        saved.copy?.file.ledger,
        saved.secrets,
        await loadLocale(),
      ]).toEqual([
        { secrets: {} },
        { locale: 'en', surface: 'paper' },
        COPY.file.ledger,
        { github: 'ghp_x' },
        'en',
      ])
    })
  })
})

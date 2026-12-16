/** appConfig.ts 的測試：今天照這台裝置的時區，可以選的語系是支援的每一種，資料源的實作是內建的每一份，儲存的地方是內建的每一種，儲存空間一開始是這個瀏覽器，挑圖示用的資料是交進來的那一份，刪除所有資料之後這個瀏覽器裡的那一份與備份都不見；換了語系之後照新的語系寫名稱 */

import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'

import { i18n } from '@/locales'

import { configOf, deviceName, namesOf, sayOf } from '../appConfig'

/** 挑圖示用的資料：一個自己的圖示 */
const ICONS = { meta: [], own: [{ categories: ['payment'], name: 'alipay', tags: ['支付寶'] }] }

describe('appConfig.ts', () => {
  describe('deviceName', () => {
    it('取一個名稱 → 裝置的種類接隨機的幾個字，每一次取的不同', () => {
      const names = [deviceName(sayOf()), deviceName(sayOf())]
      expect([names.map((name) => /^\S+ [0-9A-F]{4}$/.test(name)), names[0] === names[1]]).toEqual([
        [true, true],
        false,
      ])
    })
  })

  describe('sayOf', () => {
    it('一句字 → 照現在的語系換成字', () => {
      expect(sayOf()({ key: 'site.start' })).toBe('開始使用')
    })
  })

  describe('namesOf', () => {
    it('現在的語系是 English → 資料源的實作與儲存的地方的名稱照英文寫', () => {
      i18n.global.locale.value = 'en'
      const names = namesOf()
      i18n.global.locale.value = 'zh-TW'
      expect([names.plugs.find((p) => p.key === 'cnyes')?.name, names.stores?.[0]?.name]).toEqual([
        'Anue',
        'This browser',
      ])
    })
  })

  describe('configOf', () => {
    it('可以選的語系 → 支援的每一種，名稱是那一種語言自己的寫法；畫面的選擇沒有選語系時用交進來的，挑圖示用的資料是交進來的那一份', () => {
      const cfg = configOf('en', 'phone', ICONS)
      expect([cfg.icons, cfg.locale, cfg.locales]).toEqual([
        ICONS,
        'en',
        [
          { key: 'zh-TW', name: '正體中文' },
          { key: 'zh-CN', name: '简体中文' },
          { key: 'en', name: 'English' },
        ],
      ])
    })

    it('一個時刻 → 現在是那一刻，今天照這台裝置的時區；儲存空間讀得到', async () => {
      const at = new Date('2026-12-14T03:00:00.000Z')
      const cfg = configOf('zh-TW', 'desk', ICONS, at)
      expect([cfg.now, cfg.today, cfg.size, await cfg.space.read()]).toEqual([
        at.toISOString(),
        new Intl.DateTimeFormat('en-CA', { timeZone: cfg.tz }).format(at),
        'desk',
        undefined,
      ])
    })

    it('資料源的實作 → 內建的每一份照詢問的順序，名稱照語系；讀服務的規格的網址寫錯 → null', async () => {
      const cfg = configOf('zh-TW', 'phone', ICONS)
      expect([
        cfg.plugs.map((p) => p.key),
        cfg.plugs.find((p) => p.key === 'cnyes')?.name,
        await cfg.discover?.(null),
      ]).toEqual([
        [
          'frankfurter',
          'twse',
          'cnyes',
          'finmind',
          'alphavantage',
          'binance',
          'coinbase',
          'kraken',
          'coingecko',
        ],
        '鉅亨',
        null,
      ])
    })

    it('儲存的地方 → 內建的每一種，第一個是這個瀏覽器、名稱照語系；不用登入的地方登入 → 沒有', async () => {
      const cfg = configOf('zh-TW', 'phone', ICONS)
      expect([
        cfg.stores?.map((s) => s.key),
        cfg.stores?.[0]?.name,
        await cfg.login?.({ key: 'github', url: 'me/data' }),
      ]).toEqual([['browser', 'github', 'drive'], '這個瀏覽器', undefined])
    })

    it('轉移到另一台裝置 → 空的轉移碼由應用程式產生，封裝之後用同一個轉移碼解得開', async () => {
      const cfg = configOf('zh-TW', 'phone', ICONS)
      const record = { secrets: { github: 'pat' }, target: { key: 'github', url: 'me/data' } }
      const sealed = await cfg.seal?.(record, '')
      const opened =
        sealed && 'text' in sealed ? await cfg.unseal?.(sealed.text, sealed.code) : undefined
      expect(opened).toEqual({ record })
    })

    it('刪除所有資料 → 這個瀏覽器的儲存空間存過的一份與備份都不見', async () => {
      const cfg = configOf('zh-TW', 'phone', ICONS)
      await cfg.space.write('{}', null)
      await cfg.space.keep('{}')
      await cfg.erase?.()
      expect([await cfg.space.read(), await cfg.space.list()]).toEqual([undefined, []])
    })
  })
})

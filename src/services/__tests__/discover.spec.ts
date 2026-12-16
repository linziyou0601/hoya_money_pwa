/** discover.ts 的測試：讀得到時交出規格的內容；網址寫錯、讀不到、回答讀不成 JSON 或連不上時是 null；規格寫明的能力 */

import { afterEach, describe, expect, it, vi } from 'vitest'

import { callsOf } from '@/__fixtures__/spec'

import { capabilitiesOf, discover } from '../discover'

/** 問到的網址 */
const asked: string[] = []

/**
 * 模擬的網路：交出回答，或連不上。
 * @param json 讀回答的內容
 * @param ok 讀得到
 */
function stubFetch(json: () => Promise<unknown>, ok = true): void {
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url)
    return { json, ok }
  })
}

describe('discover.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    asked.length = 0
  })

  describe('discover', () => {
    it('讀得到 → 規格的內容', async () => {
      stubFetch(async () => ({ hoya: 1 }))
      expect([await discover('https://prices.example/.well-known/hoya'), asked]).toEqual([
        { hoya: 1 },
        ['https://prices.example/.well-known/hoya'],
      ])
    })

    it('網址寫錯 → null，也不問；讀不到、讀不成 JSON → null', async () => {
      stubFetch(async () => ({ hoya: 1 }), false)
      const missing = await discover(null)
      const failed = await discover('https://a.example/.well-known/hoya')
      stubFetch(async () => {
        throw new SyntaxError('Unexpected token')
      })
      const broken = await discover('https://b.example/.well-known/hoya')
      expect([missing, failed, broken, asked.length]).toEqual([null, null, null, 2])
    })

    it('連不上 → null', async () => {
      vi.stubGlobal('fetch', async () => {
        throw new TypeError('Failed to fetch')
      })
      expect(await discover('https://c.example/.well-known/hoya')).toBeNull()
    })
  })
  describe('capabilitiesOf', () => {
    it('合規格的服務 → 規格寫明的每一項能力怎麼呼叫；網址寫錯、讀不到或不合這一種用途 → 沒有能力', async () => {
      stubFetch(async () => ({ capabilities: callsOf('bars', 'price'), hoya: 1 }))
      const source = await capabilitiesOf('https://prices.example', 'source')
      const storage = await capabilitiesOf('https://prices.example', 'storage')
      const wrong = await capabilitiesOf('not a url', 'source')
      stubFetch(async () => ({}), false)
      const missing = await capabilitiesOf('https://prices.example', 'source')
      expect([source, storage, wrong, missing]).toEqual([callsOf('bars', 'price'), {}, {}, {}])
    })
  })
})

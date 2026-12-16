/** openApi.ts 的測試：規格的版本與網址、讀驗證與 OAuth2 的登入、讀每一項能力的方法與路徑、一項能力的網址、讀規格與宣告的市場、讀到的寫成幾句、自訂的鍵、登記的實作與本裝置上的憑證 */

import { describe, expect, it } from 'vitest'

import { say } from '@/__fixtures__/say'
import { callsOf } from '@/__fixtures__/spec'
import { NOW, widgetEnv } from '@/__fixtures__/widgetEnv'

import {
  callUrl,
  credOf,
  customHost,
  customKey,
  isCustom,
  plugsOf,
  readAuth,
  readCalls,
  readSpec,
  specLines,
  specUrl,
  specVersion,
} from '../openApi'

/** 虛構的帳本的環境 */
const ENV = widgetEnv()

/** 能回答價格與 K 線、驗證是金鑰的服務 */
const PRICES = {
  auth: { type: 'key' },
  capabilities: callsOf('bars', 'price'),
  hoya: 1,
  name: '例子',
}

/** OAuth2 的登入：授權的網址、換權杖的網址、用戶端與範圍 */
const OAUTH = {
  authorize: 'https://auth.example/authorize',
  client: 'hoya-app',
  scope: 'prices',
  token: 'https://auth.example/token',
  type: 'oauth2',
}

/** 服務宣告的市場 */
const JP = { key: 'jp', name: '東京證券交易所', symbol: '[0-9]{4}' }

describe('openApi.ts', () => {
  describe('specVersion', () => {
    it('規格 → 版本是 1', () => {
      expect(specVersion()).toBe(1)
    })
  })

  describe('specUrl', () => {
    it('https 的網址、http 與寫錯的 → 換成網址根的規格，其餘沒有', () => {
      expect([
        specUrl('https://prices.example/api'),
        specUrl('http://prices.example'),
        specUrl('不是網址'),
      ]).toEqual(['https://prices.example/.well-known/hoya', null, null])
    })
  })

  describe('readAuth', () => {
    it('沒有寫、金鑰與 OAuth2 → 驗證的方式，OAuth2 帶著登入的網址、用戶端與範圍，範圍沒寫時是空的', () => {
      const noScope = { ...OAUTH, scope: undefined }
      expect([
        readAuth({}),
        readAuth({ auth: { type: 'key' } }),
        readAuth({ auth: OAUTH }),
        readAuth({ auth: noScope }),
      ]).toEqual([
        { auth: 'none' },
        { auth: 'key' },
        {
          auth: 'oauth2',
          oauth: {
            authorize: OAUTH.authorize,
            client: 'hoya-app',
            scope: 'prices',
            token: OAUTH.token,
          },
        },
        {
          auth: 'oauth2',
          oauth: { authorize: OAUTH.authorize, client: 'hoya-app', scope: '', token: OAUTH.token },
        },
      ])
    })

    it('OAuth2 少了用戶端、換權杖的網址用 http → 寫出要宣告的', () => {
      const problem = (auth: unknown): string => {
        const r = readAuth({ auth })
        return 'problem' in r ? say(r.problem) : ''
      }
      const want = 'OAuth2 要宣告 https 的授權網址、換權杖的網址與用戶端的識別'
      expect([
        problem({ ...OAUTH, client: '' }),
        problem({ ...OAUTH, token: 'http://auth.example/token' }),
      ]).toEqual([want, want])
    })
  })

  describe('readCalls', () => {
    it('每一項寫方法與路徑 → 讀出怎麼呼叫，規格以外的名稱略過；沒有寫能力 → 空的', () => {
      const doc = {
        drop: { method: 'POST', path: '/v2/snapshots/{id}/remove' },
        price: { method: 'GET', path: '/quotes' },
        ship: { method: 'GET', path: '/ship' },
      }
      expect([readCalls(doc), readCalls(undefined)]).toEqual([
        {
          calls: {
            drop: { method: 'POST', path: '/v2/snapshots/{id}/remove' },
            price: { method: 'GET', path: '/quotes' },
          },
        },
        { calls: {} },
      ])
    })

    it('少了方法或路徑、方法不在清單、路徑不以 / 開頭、刪除的路徑沒有識別的那一格 → 寫出是哪一項能力', () => {
      const problem = (doc: unknown): string => {
        const r = readCalls(doc)
        return 'problem' in r ? say(r.problem) : ''
      }
      const text = (name: string): string =>
        `「${name}」要寫方法與以 / 開頭的路徑，刪除一份備份的路徑裡要有 {id}`
      expect([
        problem({ price: {} }),
        problem({ price: { method: 'FETCH', path: '/price' } }),
        problem({ read: { method: 'GET', path: 'file' } }),
        problem({ drop: { method: 'DELETE', path: '/backups' } }),
      ]).toEqual([text('價格'), text('價格'), text('讀檔案'), text('刪除一份備份')])
    })
  })

  describe('callUrl', () => {
    it('路徑接在服務的網址的根後面 → 備份的識別代進路徑，查詢的參數接在後面', () => {
      expect([
        callUrl('https://files.example/app', '/file'),
        callUrl('https://files.example', '/backups/{id}', { id: 'b 1/2' }),
        callUrl('https://prices.example', '/price?v=2', {
          query: { market: 'tw', symbol: '2330' },
        }),
      ]).toEqual([
        'https://files.example/file',
        'https://files.example/backups/b%201%2F2',
        'https://prices.example/price?v=2&market=tw&symbol=2330',
      ])
    })
  })

  describe('readSpec', () => {
    it('能回答價格的服務、只能列出的與版本不符的 → 讀到名稱、驗證與能做的事，其餘寫原因', () => {
      const problem = (doc: unknown): string => {
        const r = readSpec(doc, 'source')
        return 'problem' in r ? say(r.problem) : ''
      }
      expect([
        readSpec(PRICES, 'source'),
        problem({ capabilities: callsOf('list'), hoya: 1 }),
        problem({ hoya: 2 }),
        problem(null),
        problem({ auth: { type: 'magic' }, hoya: 1 }),
      ]).toEqual([
        { auth: 'key', capabilities: callsOf('bars', 'price'), markets: [], name: '例子' },
        '缺少價格',
        'hoya 開放介面的規格的版本要是 1',
        '目前讀取不到這個服務的規格',
        '不支援的驗證方式：magic',
      ])
    })

    it('宣告了市場與 OAuth2 → 讀出每一個市場與登入；市場的鍵和內建的重複或寫法讀不懂時寫是第幾個', () => {
      const problem = (markets: unknown): string => {
        const r = readSpec({ ...PRICES, markets }, 'source')
        return 'problem' in r ? say(r.problem) : ''
      }
      const read = readSpec({ ...PRICES, auth: OAUTH, markets: [JP] }, 'source')
      expect([
        'problem' in read ? read : [read.markets, read.oauth?.client],
        problem([JP, { ...JP, key: 'us' }]),
        problem([{ ...JP, symbol: '[0-9' }]),
        problem(JP),
      ]).toEqual([
        [[JP], 'hoya-app'],
        '宣告的第 2 個市場要有小寫的鍵、名稱與讀得懂的代號的寫法，鍵不和其他市場重複',
        '宣告的第 1 個市場要有小寫的鍵、名稱與讀得懂的代號的寫法，鍵不和其他市場重複',
        '宣告的市場必須是一串市場',
      ])
    })

    it('儲存的地方只能回答價格 → 缺少讀、寫、留一份與列出', () => {
      const r = readSpec({ capabilities: callsOf('price'), hoya: 1 }, 'storage')
      expect('problem' in r ? say(r.problem) : '').toBe('缺少讀檔案、寫檔案、留一份備份、列出備份')
    })
  })

  describe('specLines', () => {
    it('讀到的規格 → 名稱、驗證與能做的事各一句', () => {
      expect(specLines(ENV, readSpec(PRICES, 'source'))).toEqual([
        '名稱：例子',
        '驗證：金鑰',
        '能做的事：價格、K 線',
      ])
    })

    it('宣告了市場 → 多一句宣告的市場', () => {
      expect(specLines(ENV, readSpec({ ...PRICES, markets: [JP] }, 'source')).at(-1)).toBe(
        '宣告的市場：東京證券交易所',
      )
    })
  })

  describe('customKey', () => {
    it('網址與還沒填好的 → hoya 加主機名稱，還不對時只有開頭', () => {
      expect([customKey('https://prices.example/x'), customKey('')]).toEqual([
        'hoya:prices.example',
        'hoya:',
      ])
    })
  })

  describe('isCustom', () => {
    it('hoya 開頭的與內建的鍵 → 只有前者是自訂的', () => {
      expect([isCustom('hoya:prices.example'), isCustom('twse')]).toEqual([true, false])
    })
  })

  describe('customHost', () => {
    it('自訂的鍵 → 去掉 hoya 的開頭，剩主機名稱', () => {
      expect(customHost('hoya:prices.example')).toBe('prices.example')
    })
  })

  describe('plugsOf', () => {
    it('帳本裡有一份自訂的資料源 → 內建的加上它，名稱是主機名稱、要網址', () => {
      expect(
        plugsOf(
          [{ key: 'hoya:prices.example', on: true, rank: 1 }],
          [{ key: 'twse', name: '證交所' }],
        ),
      ).toEqual([
        { key: 'twse', name: '證交所' },
        { custom: true, key: 'hoya:prices.example', name: 'prices.example', url: true },
      ])
    })
  })

  describe('credOf', () => {
    it('沒有、金鑰、登入中、過期與過期但有更新用的權杖 → 有沒有、登入的人與過期了沒有，不知道登入的人時沒有', () => {
      const until = (ms: number): string => new Date(Date.parse(NOW) + ms).toISOString()
      expect([
        credOf(undefined, NOW),
        credOf('k', NOW),
        credOf({ token: 't', until: until(1000), who: 'me' }, NOW),
        credOf({ token: 't', until: until(-1), who: 'me' }, NOW),
        credOf({ refresh: 'r', token: 't', until: until(-1), who: '' }, NOW),
      ]).toEqual([
        { has: false },
        { has: true },
        { expired: false, has: true, who: 'me' },
        { expired: true, has: true, who: 'me' },
        { expired: false, has: true },
      ])
    })
  })
})

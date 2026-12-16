/** transfer.ts 的測試：產生的轉移碼的寫法；封裝之後用同一個轉移碼解得開，寫法不同的同一個碼也解得開；轉移碼不對、內容被改過、讀不出或過期時交回問題；自己輸入的轉移碼太短時封裝不了 */

import { describe, expect, it } from 'vitest'

import { lensLedger } from '@/__fixtures__/smallLedger'
import { fileOf } from '@/utils/file/saveFile'

import { openRecord, sealRecord, transferCode } from '../transfer'

/** 本裝置的那一筆：本機的那一份、憑證與選的儲存的地方 */
const RECORD = {
  copy: { file: fileOf(lensLedger(), {}, [], '手機'), synced: 'abc' },
  secrets: { drive: { token: 't', until: '2027-01-01', who: 'me' }, github: 'ghp_x' },
  target: { key: 'github', url: 'me/data' },
}

/** 封裝的那一刻 */
const AT = new Date('2026-12-14T03:00:00.000Z')

/**
 * 封裝成轉移的內容，封裝不了時讓測試失敗。
 * @param code 轉移碼
 * @returns 轉移的內容
 */
async function sealed(code: string): Promise<string> {
  const r = await sealRecord(RECORD, code, AT)
  if (!('text' in r)) throw new Error(r.problem.key)
  return r.text
}

describe('transfer.ts', () => {
  describe('transferCode', () => {
    it('產生 → 分組以 - 相接，沒有容易看錯的字；每一次不同', () => {
      const code = transferCode()
      expect([
        /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/.test(code),
        code === transferCode(),
      ]).toEqual([true, false])
    })
  })

  describe('sealRecord', () => {
    it('產生的轉移碼 → 帶著版本、鹽、IV 與密文，看不到裡面的憑證', async () => {
      const text = await sealed(transferCode())
      expect([text.split('.').length, text.startsWith('hoya1.'), text.includes('ghp_x')]).toEqual([
        4,
        true,
        false,
      ])
    })

    it('轉移碼是空的 → 產生一個，交回用的轉移碼，用它解得開', async () => {
      const r = await sealRecord(RECORD, ' ', AT)
      const code = 'code' in r ? r.code : ''
      const text = 'text' in r ? r.text : ''
      expect([
        /^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/.test(code),
        await openRecord(text, code, AT),
      ]).toEqual([true, { record: RECORD }])
    })

    it('自己輸入太短的轉移碼 → 問題', async () => {
      expect(await sealRecord(RECORD, 'ab-12', AT)).toEqual({
        problem: { key: 'file.transfer.shortCode', params: { n: 8 } },
      })
    })
  })

  describe('openRecord', () => {
    it('同一個轉移碼、到期之前 → 那一筆；小寫、空白與全形的寫法也解得開', async () => {
      const text = await sealed('ABCD-EFGH-JKMN')
      const soon = new Date('2026-12-14T03:09:00.000Z')
      expect([
        await openRecord(text, 'ABCD-EFGH-JKMN', soon),
        await openRecord(` ${text}\n`, 'abcd efgh ｊｋｍｎ', soon),
      ]).toEqual([{ record: RECORD }, { record: RECORD }])
    })

    it('轉移碼不對、密文被改過 → 轉移碼不對的問題；別的字 → 讀不出；過了到期的時間 → 過期', async () => {
      const text = await sealed('ABCD-EFGH-JKMN')
      const [head = '', tail = ''] = [text.slice(0, -4), text.slice(-4)]
      const changed = `${head}${tail === 'AAAA' ? 'BBBB' : 'AAAA'}`
      const results = await Promise.all([
        openRecord(text, 'ABCD-EFGH-JKMX', AT),
        openRecord(changed, 'ABCD-EFGH-JKMN', AT),
        openRecord('hoya1.@@.@@.@@', 'ABCD-EFGH-JKMN', AT),
        openRecord('{"ledger":{}}', 'ABCD-EFGH-JKMN', AT),
        openRecord(text, 'ABCD-EFGH-JKMN', new Date('2026-12-14T03:11:00.000Z')),
      ])
      expect(results.map((r) => ('problem' in r ? r.problem.key : 'record'))).toEqual([
        'file.transfer.wrongCode',
        'file.transfer.wrongCode',
        'file.transfer.unreadable',
        'file.transfer.unreadable',
        'file.transfer.expired',
      ])
    })
  })
})

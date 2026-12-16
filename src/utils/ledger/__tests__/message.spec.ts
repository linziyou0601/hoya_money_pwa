/** message.ts 的測試：一句字、包起來的字、拋出的錯誤與照語系換字 */

import { describe, expect, it } from 'vitest'

import { say } from '@/__fixtures__/say'
import { i18n } from '@/locales'

import {
  isMessage,
  literal,
  locatedOf,
  message,
  MessageError,
  paramOf,
  translator,
} from '../message'

describe('message.ts', () => {
  describe('MessageError', () => {
    it('帶著一句字拋出 → 錯誤裡留著那一句字', () => {
      const detail = literal('x')
      expect(() => {
        throw new MessageError(detail)
      }).toThrow(expect.objectContaining({ detail }))
    })
  })

  describe('message', () => {
    it('只有鍵 → 沒有 params', () => {
      expect(message('common.listSeparator')).toEqual({ key: 'common.listSeparator' })
    })

    it('有代進去的值 → 一起帶著', () => {
      expect(message('common.text', { text: 'a' })).toEqual({
        key: 'common.text',
        params: { text: 'a' },
      })
    })
  })

  describe('literal', () => {
    it('使用者給的字 → 換字之後原樣顯示', () => {
      expect(say(literal('活存'))).toBe('活存')
    })
  })

  describe('translator', () => {
    it('代進去的值是幾句字 → 每一句換成字，以語系的分隔號相接', () => {
      expect(say(message('common.text', { text: [literal('甲'), literal('乙')] }))).toBe('甲、乙')
    })

    it('代進去的值是數字 → 寫成數字', () => {
      expect(say(message('common.text', { text: 12 }))).toBe('12')
    })

    it('代進去的值有數字 n → 照單複數挑那一句', () => {
      const english = translator((key, named, count) =>
        i18n.global.t(
          key,
          named,
          count === undefined ? { locale: 'en' } : { locale: 'en', plural: count },
        ),
      )
      expect(english(message('items.counted.entry', { n: 1 }))).toBe('1 transaction')
      expect(english(message('items.counted.entry', { n: 3 }))).toBe('3 transactions')
    })

    it('換字的函式 → 每一個鍵交給語系的翻譯函式', () => {
      const keys: string[] = []
      const lookup = translator((key) => {
        keys.push(key)
        return key
      })
      lookup(message('common.text', { text: 'a' }))
      expect(keys).toEqual(['common.listSeparator', 'common.text'])
    })
  })

  describe('isMessage', () => {
    it('一句字 → true；字、數與清單 → false', () => {
      expect([message('common.text'), 'a', 1, ['a'], undefined].map(isMessage)).toEqual([
        true,
        false,
        false,
        false,
        false,
      ])
    })
  })

  describe('locatedOf', () => {
    it('帶著位置的問題 → 位置與問題本身；沒有位置的問題 → 原樣，位置是沒有', () => {
      const at = message('problems.atLine', { index: 2 })
      const inner = message('problems.fieldMissing', { key: 'from' })
      const plain = message('problems.none')
      expect([
        locatedOf(message('problems.located', { at, problem: inner })),
        locatedOf(plain),
        locatedOf(message('problems.located', { at: 'x', problem: inner })),
      ]).toEqual([
        { at, problem: inner },
        { problem: plain },
        { problem: message('problems.located', { at: 'x', problem: inner }) },
      ])
    })
  })

  describe('paramOf', () => {
    it('字串與數字 → 原樣，其餘的值 → 寫成字', () => {
      expect([paramOf('a'), paramOf(1), paramOf(undefined), paramOf(true)]).toEqual([
        'a',
        1,
        'undefined',
        'true',
      ])
    })
  })
})

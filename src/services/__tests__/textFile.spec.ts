/** textFile.ts 的測試：模擬的剪貼簿與頁面；字放進剪貼簿，存成的檔帶著檔名與內容由連結下載，選了檔讀出字、關掉選檔時是沒有 */

import { afterEach, describe, expect, it, vi } from 'vitest'

import { copyText, pickText, saveText } from '../textFile'

/** 模擬的頁面建的每一個元素：種類與設好的屬性 */
const made: Array<Record<string, unknown>> = []

/**
 * 模擬的頁面：建元素時記下來，按連結時記下按了，按選檔時照交進來的檔觸發選好或取消。
 * @param picked 選檔時選的檔，沒有時當成關掉選檔
 */
function stubDocument(picked?: File): void {
  vi.stubGlobal('document', {
    createElement: (tag: string) => {
      const listeners: Record<string, () => void> = {}
      const element: Record<string, unknown> = {
        addEventListener: (type: string, listener: () => void) => {
          listeners[type] = listener
        },
        click: () => {
          element.clicked = true
          if (tag === 'input') {
            element.files = picked ? [picked] : []
            listeners[picked ? 'change' : 'cancel']?.()
          }
        },
        tag,
      }
      made.push(element)
      return element
    },
  })
}

describe('textFile.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    made.length = 0
  })

  describe('copyText', () => {
    it('一段字 → 放進剪貼簿', async () => {
      const copied: string[] = []
      vi.stubGlobal('navigator', {
        clipboard: { writeText: async (text: string) => void copied.push(text) },
      })
      await copyText('hoya1.abc')
      expect(copied).toEqual(['hoya1.abc'])
    })
  })

  describe('saveText', () => {
    it('檔名與字 → 建一個帶著檔名的連結按下去，連結指到內容', async () => {
      stubDocument()
      saveText('hoya.txt', 'hoya1.abc')
      const link = made[0] ?? {}
      const href = String(link.href)
      expect([link.tag, link.download, link.clicked, href.startsWith('blob:')]).toEqual([
        'a',
        'hoya.txt',
        true,
        true,
      ])
    })
  })

  describe('pickText', () => {
    it('選了一個檔 → 讀出檔名與裡面的字；關掉選檔 → 沒有；收轉移的內容與匯出的檔', async () => {
      stubDocument(new File(['hoya1.abc'], 'hoya.txt'))
      const picked = await pickText()
      stubDocument()
      expect([picked, await pickText(), made[0]?.type, made[0]?.accept]).toEqual([
        { name: 'hoya.txt', text: 'hoya1.abc' },
        undefined,
        'file',
        '.txt,.json,text/plain,application/json',
      ])
    })
  })
})

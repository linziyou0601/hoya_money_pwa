/** colors.ts 的測試：位元組與十六進位的換算、位元組與線性光的內插、照倍數調深淺，與讀出頁面上的色票 */

import { afterEach, describe, expect, it } from 'vitest'

import { blend, bytesOf, hexOf, mix, paletteOf, shade } from '../colors'

describe('colors.ts', () => {
  describe('bytesOf', () => {
    it('一個顏色 → 紅、綠、藍的位元組', () => {
      expect(bytesOf('#12ab00')).toEqual([0x12, 0xab, 0x00])
    })
  })

  describe('hexOf', () => {
    it('有小數的位元組 → 四捨五入成兩位的十六進位；和 bytesOf 互為反向', () => {
      expect(hexOf([18.4, 170.6, 0])).toBe('#12ab00')
      expect(hexOf(bytesOf('#a0b1c2'))).toBe('#a0b1c2')
    })
  })

  describe('mix', () => {
    it('比例 0 與 1 → 起點與終點；一半 → 每一個位元組的中間', () => {
      expect([mix('#000000', '#ffffff', 0), mix('#000000', '#ffffff', 1)]).toEqual([
        '#000000',
        '#ffffff',
      ])
      expect(mix('#000000', '#ff8000', 0.5)).toBe('#804000')
    })
  })

  describe('blend', () => {
    it('在線性光裡內插 → 兩端是起點與終點，一半比位元組的中間亮；超出範圍的比例夾回', () => {
      expect(blend('#000000', '#ffffff', 0)).toBe('#000000')
      expect(blend('#000000', '#ffffff', 1)).toBe('#ffffff')
      expect(blend('#000000', '#ffffff', 0.5)).toBe('#bcbcbc')
      expect(blend('#000000', '#ffffff', 2)).toBe('#ffffff')
    })
  })

  describe('shade', () => {
    it('倍數 1 → 同一個顏色；小於 1 → 變深；超出範圍 → 夾回', () => {
      expect(shade('#808080', 1)).toBe('#808080')
      expect(bytesOf(shade('#808080', 0.5))[0]).toBeLessThan(0x80)
      expect(shade('#ffffff', 3)).toBe('#ffffff')
    })
  })

  describe('paletteOf', () => {
    afterEach(() => {
      Reflect.deleteProperty(HTMLCanvasElement.prototype, 'getContext')
    })

    it('畫布把每一個顏色塗成同一個像素 → 每一個色票的顏色是那一個像素，鍵是名稱的小駝峰，讀完移除暫時的元素', () => {
      const fake = {
        fillRect: () => undefined,
        fillStyle: '',
        getImageData: () => ({ data: new Uint8ClampedArray([1, 2, 3, 255]) }),
      }
      Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
        configurable: true,
        value: () => fake,
      })
      const palette = paletteOf()
      expect([palette.PAPER, palette.CLAY.wallShade, palette.FIGURE.sailorTrim]).toEqual([
        '#010203',
        '#010203',
        '#010203',
      ])
      expect(palette.SKIES.night.foam).toBe('#010203')
      expect([palette.tone(null), palette.tone('--color-gain')]).toEqual(['#010203', '#010203'])
      expect(document.body.querySelector('i')).toBeNull()
    })
  })
})

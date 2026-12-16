/** useIcons.ts 的測試：載入每一個圖示集，讀出挑圖示用的資料，讀一個圖示的邊長與路徑 */

import { beforeAll, describe, expect, it } from 'vitest'

import { stubIconFetch } from '@/__fixtures__/icons'

import { iconIndex, loadIcons, useIcons, useSolidIcons } from '../useIcons'

describe('useIcons.ts', () => {
  beforeAll(() => {
    stubIconFetch()
  })

  describe('loadIcons', () => {
    it('載入兩次 → 交回同一個載入', () => {
      expect(loadIcons()).toBe(loadIcons())
    })
  })

  describe('iconIndex', () => {
    it('載入好之後 → 自己的與 Phosphor 的每一個圖示的說明', async () => {
      await loadIcons()
      const { meta, own } = iconIndex()
      const house = meta.find((m) => m.name === 'house')
      expect([
        own.some((m) => m.name === 'alipay'),
        own.some((m) => m.name === 'house'),
        Array.isArray(house?.categories),
      ]).toEqual([true, false, true])
    })
  })

  describe('useIcons', () => {
    it('載入好之後 → 線條與實心各是那一種的路徑，邊長是圖示集的', async () => {
      const shapeOf = useIcons()
      await loadIcons()
      const line = shapeOf('ph:house', 'line')
      const fill = shapeOf('ph:house', 'fill')
      expect(line?.box).toBe(256)
      expect(line?.paths.length).toBeGreaterThan(0)
      expect(fill?.paths).not.toEqual(line?.paths)
    })

    it('自己的圖示沒有畫線條 → 用實心的', async () => {
      const shapeOf = useIcons()
      await loadIcons()
      expect(shapeOf('hoya:easycard', 'line')).toEqual(shapeOf('hoya:easycard', 'fill'))
    })

    it('沒有這個圖示或圖示集 → 沒有', async () => {
      const shapeOf = useIcons()
      await loadIcons()
      expect([shapeOf('ph:no-such-icon', 'line'), shapeOf('xx:house', 'line')]).toEqual([
        undefined,
        undefined,
      ])
    })
  })

  describe('useSolidIcons', () => {
    it('載入好之後 → 讀到的是實心的路徑；沒有這個圖示 → 沒有', async () => {
      const solid = useSolidIcons()
      await loadIcons()
      expect(solid('ph:house')).toEqual(useIcons()('ph:house', 'fill'))
      expect(solid('ph:no-such-icon')).toBeUndefined()
    })
  })
})

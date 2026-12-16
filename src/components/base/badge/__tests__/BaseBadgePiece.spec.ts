/** BaseBadgePiece.vue 的測試：框沿用底形與自己的粗細，壓在前面的裝飾描框，記號帶輔色 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'
import { BADGE_BASES, BADGE_TRIMS } from '@/constants/badges'

import BaseBadgePiece from '../BaseBadgePiece.vue'

/**
 * 包在 SVG 裡畫一塊。
 * @param props 這一塊的屬性
 * @returns 包著它的 SVG
 */
function drawn(props: InstanceType<typeof BaseBadgePiece>['$props']) {
  return mount({
    components: { BaseBadgePiece },
    data: () => ({ props }),
    template: '<svg><BaseBadgePiece v-bind="props" /></svg>',
  })
}

describe('BaseBadgePiece.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('框 → 再畫一次底形，留著框自己的粗細', () => {
    const [ring] = BADGE_TRIMS.ring.front
    if (!ring) throw new Error('no ring')
    const el = drawn({ base: BADGE_BASES.circle.shape, front: true, piece: ring }).get('circle')
    expect([el.attributes('r'), el.attributes('stroke-width')]).toEqual(['45', '5'])
  })

  it('雙框裡面那一圈 → 包一層縮小的 g', () => {
    const inner = BADGE_TRIMS.double.front[1]
    if (!inner) throw new Error('no inner ring')
    const g = drawn({ base: BADGE_BASES.circle.shape, front: true, piece: inner }).get('g')
    expect(g.attributes('transform')).toBe('translate(50 50) scale(0.84) translate(-50 -50)')
  })

  it('壓在前面的裝飾 → 沿外形描框，粗細照圖示畫出來的寬換算', async () => {
    const [crown] = BADGE_TRIMS.crown.front
    if (!crown) throw new Error('no crown')
    const wrapper = drawn({ front: true, piece: crown })
    await nextTick()
    const svg = wrapper.get('svg svg')
    expect(Number(svg.attributes('stroke-width'))).toBeCloseTo((4 * 256) / 36)
    expect(svg.classes()).toContain('[paint-order:stroke]')
  })

  it('角落的記號帶輔色 → 底是輔色；記號裡的小圖示 → 沒有輔色', async () => {
    const [pip, pipMain] = BADGE_TRIMS.star.front
    if (!pip || !pipMain) throw new Error('no pip')
    const circle = drawn({ front: true, piece: pip, secondary: 'yellow' }).get('circle')
    const glyph = drawn({ front: true, piece: pipMain, secondary: 'yellow' })
    await nextTick()
    expect([circle.attributes('data-hue'), circle.classes()]).toEqual([
      'yellow',
      ['fill-(--color-hue)'],
    ])
    expect(glyph.get('svg svg').attributes('data-hue')).toBeUndefined()
  })
})

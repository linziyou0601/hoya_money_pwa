/** BaseLevelIcon.vue 的測試：每一個等級一個實心的圖示與那個等級的顏色，給了圖示時換掉圖示、顏色照等級 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { Level } from '@/types/lens'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import BaseIcon from '../BaseIcon.vue'
import BaseLevelIcon from '../BaseLevelIcon.vue'

/** 每一個等級與它的圖示 */
const CASES: Array<[Level, string]> = [
  ['neutral', 'ph:info'],
  ['good', 'ph:check-circle'],
  ['warning', 'ph:warning'],
  ['serious', 'ph:warning-octagon'],
  ['critical', 'ph:x-circle'],
]

describe('BaseLevelIcon.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('每一個等級 → 那個等級的圖示、實心與那個等級的顏色', () => {
    expect(
      CASES.map(([level]) => {
        const icon = mount(BaseLevelIcon, { props: { level } }).findComponent(BaseIcon)
        return [icon.props('name'), icon.props('variant'), icon.classes().includes(`text-${level}`)]
      }),
    ).toEqual(CASES.map(([, name]) => [name, 'fill', true]))
  })

  it('給了圖示 → 換掉圖示，顏色照等級', () => {
    const icon = mount(BaseLevelIcon, {
      props: { icon: 'ph:lightbulb', level: 'neutral' },
    }).findComponent(BaseIcon)
    expect([icon.props('name'), icon.classes().includes('text-neutral')]).toEqual([
      'ph:lightbulb',
      true,
    ])
  })
})

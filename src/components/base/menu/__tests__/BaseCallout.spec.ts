/** BaseCallout.vue 的測試：等級的圖示與顏色和提示訊息相同、換掉的圖示、名稱與說明、說明下面的內容，沒有關閉、沒有 role */

import { mount, type VueWrapper } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'
import { h } from 'vue'

import type { Level } from '@/types/lens'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import BaseCallout from '../BaseCallout.vue'
import BaseToast from '../BaseToast.vue'

/** 每一個等級 */
const LEVELS: Level[] = ['neutral', 'good', 'warning', 'serious', 'critical']

/**
 * 一塊的等級的圖示的名稱與 class。
 * @param wrapper 畫出來的元件
 * @returns 圖示的名稱與 class
 */
function iconOf(wrapper: VueWrapper): [unknown, string] {
  const icon = wrapper.findComponent({ name: 'BaseIcon' })
  return [icon.props('name'), icon.classes().join(' ')]
}

describe('BaseCallout.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('沒有等級 → 中性的圖示與顏色，沒有關閉、沒有 role', () => {
    const wrapper = mount(BaseCallout, { props: { name: '進階' } })
    expect([
      wrapper.attributes('data-ui'),
      wrapper.attributes('data-level'),
      wrapper.attributes('role'),
      wrapper.find('button').exists(),
    ]).toEqual(['callout', 'neutral', undefined, false])
  })

  it('每一個等級 → 圖示與顏色和同一個等級的提示訊息相同', () => {
    const same = LEVELS.map((level) => {
      const callout = iconOf(mount(BaseCallout, { props: { level, name: '一句' } }))
      const toast = iconOf(mount(BaseToast, { props: { level, name: '一句' } }))
      return (
        callout[0] === toast[0] &&
        callout[1].includes(`text-${level}`) &&
        toast[1].includes(`text-${level}`)
      )
    })
    expect(same).toEqual(LEVELS.map(() => true))
  })

  it('名稱、說明與給了圖示 → 名稱在上、說明在下，圖示換掉，顏色照等級', () => {
    const wrapper = mount(BaseCallout, {
      props: { icon: 'ph:lightbulb', level: 'warning', name: '注意', note: '簡單記一年。' },
    })
    expect([
      wrapper.text(),
      iconOf(wrapper)[0],
      iconOf(wrapper)[1].includes('text-warning'),
    ]).toEqual(['注意簡單記一年。', 'ph:lightbulb', true])
  })

  it('說明下面的內容 → 畫在說明的下面', () => {
    const wrapper = mount(BaseCallout, {
      props: { level: 'critical', note: '寫不進去' },
      slots: { default: () => h('ul', { id: 'lines' }, [h('li', '一句')]) },
    })
    expect(wrapper.get('#lines').text()).toBe('一句')
  })
})

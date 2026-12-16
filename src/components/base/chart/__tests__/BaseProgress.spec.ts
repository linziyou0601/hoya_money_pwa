/** BaseProgress.vue 的測試：走了多少、中間寫幾成、等級與色系的顏色、名稱與說明 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseProgress from '../BaseProgress.vue'

describe('BaseProgress.vue', () => {
  it('超過 1 → 環畫滿，中間寫實際的幾成；有等級 → 那一個等級的顏色', () => {
    const wrapper = mount(BaseProgress, {
      props: { level: 'critical', name: '交通', note: '超過 120', value: 1.12 },
    })
    const arc = wrapper.findAll('circle')[1]
    expect(arc?.attributes('stroke-dasharray')).toBe('251.327 251.327')
    expect(arc?.classes()).toContain('stroke-critical')
    expect(wrapper.get('[data-center]').text()).toBe('112%')
    expect(wrapper.get('figcaption').text()).toBe('交通超過 120')
  })

  it('有色系沒有等級 → 那一個色系；都沒有 → 強調色；不寫名稱 → 下面只寫說明，名稱給螢幕閱讀器', () => {
    const hue = mount(BaseProgress, { props: { hue: 'sky', name: '目標', value: 0.5 } })
    expect(hue.findAll('circle')[1]?.classes()).toContain('stroke-(color:--color-hue)')
    const quiet = mount(BaseProgress, {
      props: { name: '預算', note: '1/3', quiet: true, value: 0.33 },
    })
    expect(quiet.findAll('circle')[1]?.classes()).toContain('stroke-accent')
    expect(quiet.get('figcaption').text()).toBe('1/3')
    expect(quiet.get('figure').attributes('aria-label')).toBe('預算　33%')
  })
})

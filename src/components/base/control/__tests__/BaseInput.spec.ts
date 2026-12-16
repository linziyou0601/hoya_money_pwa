/** BaseInput.vue 的測試：名稱、框、說明或問題由上到下，多行的照內容長高、數字與沒有框的框，打字與填好了發出事件，畫出來時游標在開頭 */

import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

import BaseInput from '../BaseInput.vue'

describe('BaseInput.vue', () => {
  it('有名稱 → 名稱寫在框的上面；不寫名稱 → 名稱寫在框的 aria-label', () => {
    const named = mount(BaseInput, { props: { hint: '例如：活存', name: '名稱' } })
    const hidden = mount(BaseInput, { props: { hideName: true, name: '備註' } })
    expect(named.get('span').text()).toBe('名稱')
    expect(named.get('input').attributes('placeholder')).toBe('例如：活存')
    expect(hidden.find('span').exists()).toBe(false)
    expect(hidden.get('input').attributes('aria-label')).toBe('備註')
  })

  it('有說明 → 最弱的小字；有問題 → 危急的顏色，取代說明，框標成 aria-invalid', () => {
    const noted = mount(BaseInput, { props: { name: '名字', note: '一句說明' } })
    const wrong = mount(BaseInput, {
      props: { name: '名稱', note: '一句說明', problem: '少了名稱' },
    })
    expect(noted.get('small').classes()).toEqual(['text-micro', 'text-faint'])
    expect(wrong.find('small').exists()).toBe(false)
    expect(wrong.get('p').text()).toBe('少了名稱')
    expect(wrong.get('input').attributes('aria-invalid')).toBe('true')
  })

  it('多行 → textarea 最少是給的行數、沒有拉高的把手；數字 → 小數的鍵盤、靠右、等寬', () => {
    const lines = mount(BaseInput, { props: { lines: 3, name: '備註' } })
    const number = mount(BaseInput, { props: { name: '計入比例', number: true, value: '0.5' } })
    expect(lines.get('textarea').attributes('rows')).toBe('3')
    expect(lines.get('textarea').classes()).toEqual(
      expect.arrayContaining(['py-item', 'resize-none']),
    )
    expect(number.get('input').attributes('inputmode')).toBe('decimal')
    expect(number.get('input').classes()).toEqual(
      expect.arrayContaining(['text-end', 'tabular-nums']),
    )
  })

  it('多行的值換了 → 高照內容，最高到上限的行數，一行的高照字的行高', async () => {
    const wrapper = mount(BaseInput, {
      attachTo: document.body,
      props: { lines: 2, name: '備註' },
    })
    const box = wrapper.get('textarea').element
    const tall = { content: 120 }
    Object.defineProperties(box, {
      clientHeight: { get: () => 56 },
      offsetHeight: { get: () => 58 },
      scrollHeight: { get: () => tall.content },
    })
    const style = document.createElement('p').style
    style.lineHeight = '24px'
    vi.spyOn(window, 'getComputedStyle').mockReturnValue(style)
    await wrapper.setProps({ value: '一\n二\n三\n四\n五' })
    const grown = box.style.height
    tall.content = 900
    await wrapper.setProps({ value: '很長的備註' })
    expect([grown, box.style.height]).toEqual(['122px', '250px'])
    wrapper.unmount()
    vi.restoreAllMocks()
  })

  it('沒有框 → 沒有底、框線與內距，滑過不換底', () => {
    const wrapper = mount(BaseInput, {
      props: { bare: true, hideName: true, lines: 2, name: '備註' },
    })
    const box = wrapper.get('textarea').classes()
    expect(wrapper.attributes('data-bare')).toBe('')
    expect(box).toEqual(expect.arrayContaining(['border-0', 'bg-transparent', 'p-0']))
    expect(box).not.toContain('hover:bg-fill-hover')
  })

  it('打字 → 發出 update:value；填好了 → 發出 change 與打的值', async () => {
    const wrapper = mount(BaseInput, { props: { name: '名稱' } })
    await wrapper.get('input').setValue('午餐')
    expect(wrapper.emitted('update:value')).toEqual([['午餐']])
    expect(wrapper.emitted('change')).toEqual([['午餐']])
  })

  it('很長的值 → 畫出來時游標在開頭', () => {
    const wrapper = mount(BaseInput, { props: { name: '備註', value: '公司聚餐，大家分攤' } })
    expect(wrapper.get('input').element.selectionStart).toBe(0)
  })
})

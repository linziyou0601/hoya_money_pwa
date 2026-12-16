/** NoteField.vue 的測試：兩行高、名稱寫在提示的輸入框；打字送出修改的事件，打的字由元件補上 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { NoteFieldProps } from '@/types/widgets'

import NoteField from '../NoteField.vue'

/** 記帳單的備註 */
const NOTE: NoteFieldProps = {
  hint: '寫下這一筆是什麼',
  name: '備註',
  on: { change: { type: 'note' } },
  value: '高蛋白餐盒',
}

describe('NoteField.vue', () => {
  it('備註 → 兩行高的輸入框，不寫名稱，提示是寫下這一筆是什麼', () => {
    const area = mount(NoteField, { props: { note: NOTE } }).get('textarea')
    expect(area.attributes('rows')).toBe('2')
    expect(area.attributes('aria-label')).toBe('備註')
    expect(area.attributes('placeholder')).toBe('寫下這一筆是什麼')
    expect(area.element.value).toBe('高蛋白餐盒')
  })

  it('打字 → 送出修改備註的事件，帶著打的字', async () => {
    const wrapper = mount(NoteField, { props: { note: NOTE } })
    await wrapper.get('textarea').setValue('晚餐')
    expect(wrapper.emitted('send')).toEqual([[{ type: 'note', value: '晚餐' }]])
  })
})

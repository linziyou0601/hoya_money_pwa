/** BaseDialog.vue 的測試：標題列的圖示、名稱、動作與關閉，釘住的幾段、內容與一排等寬的動作，按了關閉發出事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'
import { h } from 'vue'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import BaseDialog from '../BaseDialog.vue'

describe('BaseDialog.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('名稱與內容 → 打開的 dialog，名稱太長時省略，最後一顆是關閉，內容在 data-body 裡捲動', () => {
    const wrapper = mount(BaseDialog, {
      props: { name: '併入' },
      slots: { default: () => h('p', '把「早餐」併入「餐飲」？') },
    })
    expect(wrapper.element.tagName).toBe('DIALOG')
    expect([
      wrapper.attributes('open'),
      wrapper.attributes('aria-modal'),
      wrapper.attributes('aria-label'),
    ]).toEqual(['', 'true', '併入'])
    expect(wrapper.get('header h2').classes()).toEqual(
      expect.arrayContaining(['truncate', 'text-body-strong']),
    )
    expect(wrapper.get('header > button:last-child').attributes('aria-label')).toBe('關閉')
    expect(wrapper.get('[data-body]').classes()).toContain('overflow-y-auto')
    expect(wrapper.find('footer').exists()).toBe(false)
  })

  it('圖示與標題列的動作 → 弱化的圖示在最前面，動作排在關閉的左邊', () => {
    const wrapper = mount(BaseDialog, {
      props: { icon: 'ph:wallet', name: '活存' },
      slots: { tools: () => h('button', { id: 'edit' }) },
    })
    expect(wrapper.get('header').element.firstElementChild?.getAttribute('data-ui')).toBe('icon')
    expect(wrapper.findComponent({ name: 'BaseIcon' }).classes()).toContain('text-dim')
    expect(wrapper.findAll('header > button').map((b) => b.attributes('id'))).toEqual([
      'edit',
      undefined,
    ])
  })

  it('釘住的與動作 → 釘住的在內容上面多一列，動作在最下面一排、每一顆等寬', () => {
    const wrapper = mount(BaseDialog, {
      props: { name: '刪除這一筆' },
      slots: { actions: () => [h('button'), h('button')], head: () => h('p', '釘住的') },
    })
    expect(wrapper.classes()).toContain('grid-rows-[auto_auto_minmax(0,1fr)_auto]')
    expect(wrapper.get('[data-head]').text()).toBe('釘住的')
    expect(wrapper.get('footer').classes()).toContain('*:flex-[1_1_0]')
    expect(wrapper.findAll('footer > button')).toHaveLength(2)
  })

  it('按了關閉 → 發出 close', async () => {
    const wrapper = mount(BaseDialog, { props: { name: '併入' } })
    await wrapper.get('header > button').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})

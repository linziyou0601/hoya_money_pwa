/** BaseToast.vue 的測試：等級的圖示與顏色、換掉的圖示、名稱與說明、動作，按了關閉發出事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'
import { h } from 'vue'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import BaseToast from '../BaseToast.vue'

describe('BaseToast.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('沒有等級 → 中性的圖示與顏色，role 是 status', () => {
    const wrapper = mount(BaseToast, { props: { name: '已經是最新的' } })
    const icon = wrapper.findComponent({ name: 'BaseIcon' })
    expect([icon.props('name'), icon.classes().includes('text-neutral')]).toEqual(['ph:info', true])
    expect(wrapper.attributes('role')).toBe('status')
  })

  it('等級 → 那一個等級的圖示與顏色', () => {
    const icon = mount(BaseToast, { props: { level: 'critical', name: '同步失敗' } }).findComponent(
      {
        name: 'BaseIcon',
      },
    )
    expect([icon.props('name'), icon.classes().includes('text-critical')]).toEqual([
      'ph:x-circle',
      true,
    ])
  })

  it('說明與動作 → 名稱下面一行說明，動作在關閉前面', () => {
    const wrapper = mount(BaseToast, {
      props: { name: '儲存了一筆交易', note: '可以復原' },
      slots: { action: () => h('button', { id: 'undo' }, '復原') },
    })
    expect(wrapper.get('p small').text()).toBe('可以復原')
    const buttons = wrapper.findAll('button')
    expect(buttons.map((b) => b.attributes('id'))).toEqual(['undo', undefined])
  })

  it('給了圖示 → 換掉等級的圖示，顏色照等級', () => {
    const icon = mount(BaseToast, {
      props: { icon: 'ph:lightbulb', name: '進階' },
    }).findComponent({ name: 'BaseIcon' })
    expect([icon.props('name'), icon.classes().includes('text-neutral')]).toEqual([
      'ph:lightbulb',
      true,
    ])
  })

  it('按了關閉 → 發出 close', async () => {
    const wrapper = mount(BaseToast, { props: { name: '已經是最新的' } })
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})

/** BaseSankey.vue 的測試：量到寬之前沒有帶子，量到之後流入、流出與結餘或超支，太長的名稱省略 */

import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import BaseSankey from '../BaseSankey.vue'

/** 量大小的觀察者收到的通知，測試裡手動呼叫 */
let notify: (() => void) | undefined

/**
 * 放上畫面、量到寬的錢的流向：字一個寬 14、一行高 20、柱寬 4。
 * @param props 屬性
 * @returns 包裝
 */
async function drawn(props: InstanceType<typeof BaseSankey>['$props']) {
  const wrapper = mount(BaseSankey, { props })
  const figure = wrapper.get('figure').element
  if (!(figure instanceof HTMLElement)) throw new Error('not an element')
  Object.defineProperty(figure, 'clientWidth', { value: 288 })
  figure.style.lineHeight = '20px'
  wrapper.get('[data-bar]').element.getBoundingClientRect = () => new DOMRect(0, 0, 4, 0)
  notify?.()
  await flushPromises()
  return wrapper
}

describe('BaseSankey.vue', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', function (callback: () => void) {
      notify = callback
      return { disconnect: () => {}, observe: () => {} }
    })
    vi.stubGlobal('requestAnimationFrame', (run: () => void) => {
      run()
      return 0
    })
    Object.defineProperty(SVGElement.prototype, 'getComputedTextLength', {
      configurable: true,
      value(this: SVGElement) {
        return [...(this.textContent ?? '')].length * 14
      },
    })
  })

  // 每一個測試之後還原
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('還沒量到寬 → 沒有帶子', () => {
    const wrapper = mount(BaseSankey, {
      props: { ins: [{ name: '薪資', value: 10 }], middle: '這個月', name: '流向', outs: [] },
    })
    expect(wrapper.findAll('path')).toHaveLength(0)
  })

  it('流入比流出多 → 右邊多一項結餘，是轉移的顏色；太長的名稱省略，提示寫出完整的', async () => {
    const wrapper = await drawn({
      ins: [{ name: '一個名稱很長的收入', value: 60000 }],
      middle: '這個月',
      name: '流向',
      outs: [{ name: '居家', value: 18000 }],
    })
    expect(wrapper.findAll('path').map((p) => p.attributes('data-kind'))).toEqual([
      'in',
      'out',
      'rest',
    ])
    const names = wrapper.findAll('tspan[data-name]').map((t) => t.text())
    expect(names).toEqual(['一個名稱很…', '這個月', '居家', '結餘'])
    expect(JSON.parse(wrapper.findAll('text')[0]?.attributes('data-tip') ?? '')).toEqual([
      '一個名稱很長的收入 60,000',
    ])
  })

  it('流出比流入多 → 左邊多一項超支', async () => {
    const wrapper = await drawn({
      ins: [{ name: '薪資', value: 100 }],
      middle: '這個月',
      name: '流向',
      outs: [{ name: '居家', text: '150 元', value: 150 }],
    })
    expect(wrapper.findAll('tspan[data-name]').map((t) => t.text())).toEqual([
      '薪資',
      '超支',
      '這個月',
      '居家',
    ])
    expect(wrapper.findAll('tspan:not([data-name])').at(-1)?.text()).toBe('150 元')
  })
})

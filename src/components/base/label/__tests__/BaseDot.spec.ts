/** BaseDot.vue 的測試：燈號的等級的顏色與形狀，色系的顏色 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { Level } from '@/types/lens'

import BaseDot from '../BaseDot.vue'

describe('BaseDot.vue', () => {
  it('等級 → data-level，那一個等級的顏色與形狀', () => {
    const classesOf = (level: Level): string[] => mount(BaseDot, { props: { level } }).classes()
    expect(mount(BaseDot, { props: { level: 'good' } }).attributes('data-level')).toBe('good')
    expect(classesOf('good')).toEqual(expect.arrayContaining(['rounded-pill', 'bg-good']))
    expect(classesOf('warning')).toEqual(
      expect.arrayContaining(['bg-warning', 'rotate-45', 'scale-86']),
    )
    expect(classesOf('serious')).toContain('[clip-path:polygon(50%_0,100%_100%,0_100%)]')
    expect(classesOf('critical')).toEqual(expect.arrayContaining(['rounded-swatch', 'bg-critical']))
    expect(classesOf('neutral')).toContain('shadow-[inset_0_0_0_var(--ring)_var(--color-neutral)]')
  })

  it('色系 → data-hue，圓的、色系的顏色', () => {
    const wrapper = mount(BaseDot, { props: { hue: 'violet' } })
    expect([wrapper.element.tagName, wrapper.attributes('data-ui')]).toEqual(['I', 'dot'])
    expect(wrapper.attributes('data-hue')).toBe('violet')
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining([
        'size-dot',
        'rounded-pill',
        'bg-[var(--color-hue,var(--color-dim))]',
      ]),
    )
  })
})

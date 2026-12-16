/** screen.ts 的測試：畫面的選擇的選項不重複，預設在選項裡，島主的穿戴第一個是不穿戴，名稱與說明在每一個語系都有，解鎖的梯子的順序、範圍與在種子帳本上解鎖的件數 */

import { describe, expect, it } from 'vitest'

import { PEOPLE } from '@/__fixtures__/seeds'
import { seedWorld } from '@/__fixtures__/smallWorld'
import { i18n, LOCALES } from '@/locales'
import { lockOf } from '@/utils/world/unlock'
import { store } from '@/utils/world/world'

import {
  KEEPER_HEADWEAR,
  KEEPER_OUTFITS,
  KEEPER_PROPS,
  KEEPERS,
  MASK_DOTS,
  SCREEN,
  SKIES,
  STYLES,
  UNLOCKS,
} from '../screen'

/**
 * 語系的鍵在每一個語系有沒有字。
 * @param keys 語系的鍵
 * @returns 少了字的鍵，附上語系
 */
function missing(keys: string[]): string[] {
  return LOCALES.flatMap((locale) =>
    keys.filter((key) => !i18n.global.te(key, locale)).map((key) => `${locale}:${key}`),
  )
}

describe('screen.ts', () => {
  it('每一份選項 → 沒有重複的項目', () => {
    for (const list of [STYLES, SKIES, KEEPERS, KEEPER_OUTFITS, KEEPER_HEADWEAR, KEEPER_PROPS])
      expect(new Set(list).size).toBe(list.length)
  })

  it('預設 → 每一個選擇都在選項裡', () => {
    expect(STYLES).toContain(SCREEN.style)
    expect(SKIES).toContain(SCREEN.sky)
    expect(KEEPERS).toContain(SCREEN.keeper)
    expect(KEEPER_OUTFITS).toContain(SCREEN.outfit)
    expect(KEEPER_HEADWEAR).toContain(SCREEN.headwear)
    expect(KEEPER_PROPS).toContain(SCREEN.prop)
    expect(SCREEN.surface).toBe('glass')
  })

  it('島主的衣服、頭飾與道具 → 第一個都是不穿戴', () => {
    expect([KEEPER_OUTFITS[0], KEEPER_HEADWEAR[0], KEEPER_PROPS[0]]).toEqual([
      'none',
      'none',
      'none',
    ])
  })

  it('晝夜 → 第一個是照時刻，其餘是一天的時刻', () => {
    expect(SKIES[0]).toBe('auto')
    expect(SKIES.slice(1).sort()).toEqual(['dawn', 'dusk', 'night', 'noon'])
  })

  it('每一種建築風格 → 每一個語系有名稱與說明', () => {
    expect(
      missing(STYLES.flatMap((k) => [`screen.styles.${k}.name`, `screen.styles.${k}.hint`])),
    ).toEqual([])
  })

  it('每一種晝夜、島主的物種與穿戴 → 每一個語系有名稱', () => {
    expect(missing(SKIES.map((k) => `screen.skies.${k}`))).toEqual([])
    expect(missing(KEEPERS.map((k) => `screen.keepers.${k}`))).toEqual([])
    expect(missing(KEEPER_OUTFITS.map((k) => `screen.outfits.${k}`))).toEqual([])
    expect(missing(KEEPER_HEADWEAR.map((k) => `screen.headwear.${k}`))).toEqual([])
    expect(missing(KEEPER_PROPS.map((k) => `screen.props.${k}`))).toEqual([])
  })

  it('隱藏金額的點 → 一串一樣的點，看不出位數', () => {
    expect(new Set(MASK_DOTS).size).toBe(1)
    expect(MASK_DOTS.length).toBeGreaterThan(1)
  })

  it('解鎖的梯子 → 門檻由小到大不重複，同一項同一個鍵只出現一次', () => {
    const at = UNLOCKS.map((u) => u.at)
    expect(at).toEqual([...new Set(at)].sort((a, b) => a - b))
    expect(new Set(UNLOCKS.map((u) => `${u.pick}:${u.key}`)).size).toBe(UNLOCKS.length)
  })

  it('解鎖的梯子 → 新加的建築風格、物種、衣服與頭飾都在梯子上，原有的與預設不在', () => {
    const laddered = (pick: string): string[] =>
      UNLOCKS.filter((u) => u.pick === pick).map((u) => String(u.key))
    expect([
      laddered('style').sort(),
      laddered('keeper').sort(),
      laddered('outfit').sort(),
      laddered('headwear').sort(),
    ]).toEqual([
      STYLES.slice(STYLES.indexOf('megalithic')).sort(),
      KEEPERS.slice(KEEPERS.indexOf('cat')).sort(),
      KEEPER_OUTFITS.slice(KEEPER_OUTFITS.indexOf('winter')).sort(),
      KEEPER_HEADWEAR.slice(KEEPER_HEADWEAR.indexOf('crown')).sort(),
    ])
  })

  it('種子帳本 → 梯子上解鎖的件數照每一個人的帳的樣子', () => {
    const unlocked = PEOPLE.map((person) => {
      const state = store(seedWorld(person).world)
      return [person.key, UNLOCKS.filter((u) => !lockOf(state, u.pick, u.key)).length]
    })
    expect(unlocked).toEqual([
      ['新手', 3],
      ['只記收支', 13],
      ['有投資', 18],
      ['有負債', 15],
      ['十年', 24],
    ])
  })
})

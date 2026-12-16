/** 素材組：一份色票建出全部的素材，素材共用一組黏土工具與一份材質與幾何的快取，dispose 釋放它們 */

import type { AssetKits, ScenePalette } from '@/types/scene'

import { clayOf } from '@/scene/render/clay'

import { buildingsOf } from './buildings'
import { charactersOf } from './characters'
import { illustrationsOf } from './emblems'
import { harborOf } from './harbor'
import { sceneryOf } from './scenery'
import { stationOf } from './station'
import { wearOf } from './wear'

/**
 * 建一組素材。
 * @param palette 色票，paletteOf 讀出的
 * @returns 色票、黏土工具、每一種素材的建模函式與釋放快取的 dispose
 */
export function kitsOf(palette: ScenePalette): AssetKits {
  // 配件的救生圈借救生站的模型，角色穿戴配件，插圖的房子借造景的民宅
  const tools = clayOf(palette)
  const station = stationOf(tools)
  const scenery = sceneryOf(tools)
  const wear = wearOf(tools, station)

  // 交出色票、黏土工具與每一種素材
  return {
    palette,
    tools,
    station,
    scenery,
    wear,
    buildings: buildingsOf(tools),
    harbor: harborOf(tools),
    characters: charactersOf(tools, palette.FIGURE, wear),
    illustrations: illustrationsOf(tools, scenery),
    dispose: tools.dispose,
  }
}

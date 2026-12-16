/** 測試用的場景的物件：讀一個物件裡每一個網格的顏色 */

import { type Material, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D } from 'three'

/**
 * 一個材質的顏色：受光的寫成十六進位，不受光的前面加 flat:，其餘的略過。
 * @param material 材質
 * @returns 顏色，略過的材質是沒有
 */
function colorOf(material: Material): string | undefined {
  if (material instanceof MeshStandardMaterial) return `#${material.color.getHexString()}`
  if (material instanceof MeshBasicMaterial) return `flat:#${material.color.getHexString()}`
  return undefined
}

/**
 * 一個物件裡每一個網格的顏色，接成一個網格的每一種材質都算。
 * @param object 物件
 * @returns 每一個顏色：受光的是十六進位，不受光的前面加 flat:
 */
export function colorsIn(object: Object3D): string[] {
  const out: string[] = []
  object.traverse((child) => {
    if (!(child instanceof Mesh)) return
    const materials: Material[] = Array.isArray(child.material) ? child.material : [child.material]
    for (const material of materials) {
      const color = colorOf(material)
      if (color) out.push(color)
    }
  })
  return out
}

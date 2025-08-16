<template>
  <!-- grid 的格線系統 -->
  <div 
    class="grid bg-neutral-200/80 dark:bg-neutral-800/80"
    :style="gridStyle"
  >
    <!-- 左側標題列儲存格 -->
    <div
      v-for="cell in gridCells"
      :key="cell.key"
      class="px-2 flex justify-center items-center text-center border-b border-r border-gray-300/70 dark:border-gray-600/70 whitespace-nowrap backdrop-blur-md"
      :class="getCellClass(cell.item)"
      :style="cell.style"
    >
      <span>{{ cell.item.name || '&emsp;' }}</span>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { useMediaQuery } from '@vueuse/core'
import { computed } from 'vue'
import type { HierarchyNodeType } from '~/types/report'

// ---------- Types ----------
interface GridCell {
  key: string
  item: HierarchyNodeType
  style: Record<string, string | number>
}

// ---------- Properties ----------
interface Props {
  item: HierarchyNodeType
  maxDepth: number
}

const props = defineProps<Props>()

// ---------- Data ----------
// 檢查是否是手機 (md 以上)
const isMobile = computed(() => {
  return useMediaQuery('(min-width: 768px)').value
})

// 最小深度，當手機時，最小深度為 1，當不是手機時，最小深度為 maxDepth - 1，但最小深度不能小於 1
const minDepth = computed(() => {
  return isMobile.value ? 1 : props.maxDepth
})

// 計算總 row 數 - 從 props.item 開始算 (所以 depth 1 是 props.item 的 children)
const totalRows = computed(() => {
  return getRowSpan(props.item, 0)
})

// Grid 樣式
const gridStyle = computed(() => {
  return {
    // 總 row 數 = 總葉子數
    gridTemplateRows: `repeat(${totalRows.value}, minmax(2.5rem, auto))`,
    // 總 col 數 = maxDepth
    gridTemplateColumns: `repeat(${props.maxDepth}, max-content)`
  }
})

// 轉換為 Grid cells
const gridCells = computed(() => {
  const cells: GridCell[] = []
  
  const traverse = (
    node: HierarchyNodeType,
    depth: number,
    rowStart: number
  ): void => {
    // 總計欄特殊處理：即使深度 < minDepth 也要顯示
    const isTotalColumn = node.dataId === 'TOTAL'

    // 如果沒有子節點，且深度 > 0，也要顯示
    const isNotRootLeafNode = node.children?.length === 0 && depth > 0
    
    // 只處理需要顯示的節點（總計欄或在深度範圍內的節點）
    if (isTotalColumn || isNotRootLeafNode || (depth >= minDepth.value && depth <= props.maxDepth)) {
      // 計算 rowSpan 和 colSpan
      const rowSpan = getRowSpan(node, depth)
      const colSpan = getColSpan(node, depth)

      // 將目前節點加入 cells
      // grid 的格線系統水平及垂直方向都是從 1 開始計算，假設值為
      // - A / B 表示從 A 到 B 之間的格線
      // - A / span B 表示從 A 開始，往右/下延伸 B 格線
      cells.push({
        key: `${node.dataId || node.name}-${depth}-${rowStart}`,
        item: node,
        style: {
          // 因為外層 index row 從 0 開始，所以 rowStart 要 + 1，從目前 row 開始，往下延伸 rowSpan 格線
          gridRow: `${rowStart + 1} / span ${rowSpan}`,
          // 因為外層 index col 從 1 開始，所以 depth 要 + 1，直接從目前 col 開始，往右延伸 colSpan 格線
          // 如果設定了 minDepth 且不是總計欄，需要調整列位置
          gridColumn: `${isTotalColumn ? depth + 1 : Math.max(depth - minDepth.value + 1, depth + 1)} / span ${colSpan}`,
          // 如果沒有子節點，則高度為 2.5rem，如果有子節點，則高度為 auto
          height: node.children?.length === 0 ? '2.5rem' : 'auto'
        }
      })
    }

    // 遞迴處理子節點
    if (node.children?.length && depth < props.maxDepth) {
      let currentRow = rowStart
      node.children.forEach(child => {
        // 遞迴處理子節點
        traverse(child, depth + 1, currentRow)
        // 計算子節點的葉子數，即該節點的 rowSpan
        // 從目前 row 開始，加上本節點的 rowSpan 數，即到達下一個 row 的 index
        currentRow += getRowSpan(child, depth + 1)
      })
    }
  }

  // 從根節點開始
  traverse(props.item, 0, 0)  
  return cells
})

// ---------- Functions ----------
// 計算 rowSpan（該節點覆蓋多少行）
/**
 * 計算 rowSpan（該節點覆蓋多少 row）
 * @param node 目前節點
 * @param depth 目前深度，depth 1 = props.item 的 children, depth 2 = children 的 children
 */
const getRowSpan = (node: HierarchyNodeType, depth: number = 1): number => {
  // 假設 node 沒有子節點，或已經到達最大深度，則回傳 1
  if (!node.children?.length || depth === props.maxDepth) return 1
  // 假設 node 有子節點，則遞迴計算子節點的 rowSpan 總和
  return node.children.reduce((sum, child) => sum + getRowSpan(child, depth + 1), 0)
}

/**
 * 計算 colSpan（該節點需要往右延伸多少 col）
 * @param node 目前節點
 * @param currentDepth 目前深度，depth 1 = props.item 的 children, depth 2 = children 的 children
 */
const getColSpan = (node: HierarchyNodeType, currentDepth: number): number => {
  // 假設 node 沒有子節點，或已經到達最大深度，則計算目前節點 depth 到 maxDepth 之間的剩餘 col 數
  if (!node.children?.length || currentDepth >= props.maxDepth) {
    // 因為自己也是一個 col，所以相差之後要 +1
    const remainingCols = props.maxDepth - currentDepth + 1
    // 防止 remainingCols 為負數 (理論上不會發生，但此處為防呆)
    return Math.max(1, remainingCols)
  }
  // 假設 node 有子節點，則回傳 1
  return 1
}

/**
 * 取得儲存格樣式
 * @param item 儲存格資料
 * @returns 儲存格樣式
 */
const getCellClass = (item: HierarchyNodeType) => {
  const baseClasses = ['transition-colors duration-150']
  
  const isTotal = item.dataId === 'TOTAL'
  
  if (isTotal) {
    baseClasses.push('font-semibold')
  }
  
  switch (item.colorType) {
    case 'green':
      if (isTotal) {
        baseClasses.push('text-emerald-900 dark:text-emerald-100 bg-emerald-100/80 dark:bg-emerald-900/35')
      } else {
        baseClasses.push('text-emerald-800 dark:text-emerald-200 bg-emerald-50/25 dark:bg-emerald-950/10')
      }
      break
    case 'red':
      if (isTotal) {
        baseClasses.push('text-rose-900 dark:text-rose-100 bg-rose-100/80 dark:bg-rose-900/35')
      } else {
        baseClasses.push('text-rose-800 dark:text-rose-200 bg-rose-50/25 dark:bg-rose-950/10')
      }
      break
    case 'blue':
      if (isTotal) {
        baseClasses.push('text-blue-900 dark:text-blue-100 bg-blue-100/80 dark:bg-blue-900/35')
      } else {
        baseClasses.push('text-blue-800 dark:text-blue-200 bg-blue-50/25 dark:bg-blue-950/10')
      }
      break
    case 'yellow':
      if (isTotal) {
        baseClasses.push('text-amber-900 dark:text-amber-100 bg-amber-100/80 dark:bg-amber-900/35')
      } else {
        baseClasses.push('text-amber-800 dark:text-amber-200 bg-amber-50/25 dark:bg-amber-950/10')
      }
      break
    default:
      if (isTotal) {
        baseClasses.push('text-slate-900 dark:text-slate-100 bg-slate-100/80 dark:bg-slate-700/35')
      } else {
        baseClasses.push('text-slate-800 dark:text-slate-200 bg-white/80 dark:bg-gray-900/80')
      }
  }
  
  return baseClasses.join(' ')
}
</script>
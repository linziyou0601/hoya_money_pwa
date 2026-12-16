/** main.ts 的測試：伺服器照環境變數與標準輸入輸出起，起不來時原因寫在標準錯誤、結束的狀態是 1 */

import { afterEach, describe, expect, it, vi } from 'vitest'

/** 起伺服器：模擬起不來 */
const { serve } = vi.hoisted(() => ({
  serve: vi.fn<() => Promise<unknown>>(async () => {
    throw new Error('no space')
  }),
}))

// 起伺服器的模組換成模擬的
vi.mock('../server', () => ({ reasonOf: (error: unknown) => String(error), serve }))

describe('main.ts', () => {
  afterEach(() => {
    process.exitCode = undefined
    vi.restoreAllMocks()
  })

  it('起不來 → 照環境變數與標準輸入輸出起，原因寫在標準錯誤，結束的狀態是 1', async () => {
    const written = vi.spyOn(process.stderr, 'write').mockReturnValue(true)
    await import('../main')
    await vi.waitFor(() => expect(written).toHaveBeenCalled())
    expect([serve.mock.calls[0], written.mock.calls[0]?.[0], process.exitCode]).toEqual([
      [process.env, process.stdin, process.stdout],
      'Error: no space\n',
      1,
    ])
  })
})

/** 本地的 MCP 伺服器的建置：入口是 src/main.ts，用到的套件與應用程式的程式打包成 dist/hoya-money-mcp.mjs 一個檔，以 node 直接執行，發版時附在 GitHub release；版本號與 commit 的短 hash 和應用程式的建置相同 */

import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'

import { BUILD_DEFINE } from '../vite.config.ts'

/** 設定的說明：https://vite.dev/guide/ssr */
export default defineConfig({
  build: {
    emptyOutDir: true,
    outDir: 'dist',
    rolldownOptions: {
      output: { entryFileNames: 'hoya-money-mcp.mjs' },
    },
    ssr: 'src/main.ts',
    target: 'node22',
  },
  define: { ...BUILD_DEFINE, 'process.env.NODE_ENV': JSON.stringify('production') },
  publicDir: false,
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('../src', import.meta.url)),
    },
  },
  root: fileURLToPath(new URL('./', import.meta.url)),
  ssr: { noExternal: true },
})

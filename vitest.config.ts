/** Vitest 的設定：純函式與本地的 MCP 伺服器在 Node 跑，元件、composable 與 store 在 jsdom 跑 */

import { fileURLToPath } from 'node:url'
import { configDefaults, defineConfig, mergeConfig } from 'vitest/config'

import viteConfig from './vite.config.ts'

/** 沿用 Vite 的設定，加上兩組測試 */
export default defineConfig((configEnv) =>
  mergeConfig(
    viteConfig(configEnv),
    defineConfig({
      test: {
        exclude: [...configDefaults.exclude, 'e2e/**'],
        projects: [
          {
            extends: true,
            test: {
              environment: 'node',
              include: [
                'src/{utils,constants,services,locales}/**/__tests__/*.spec.ts',
                'mcp/src/**/__tests__/*.spec.ts',
              ],
              name: 'node',
            },
          },
          {
            extends: true,
            test: {
              environment: 'jsdom',
              include: [
                'src/__tests__/*.spec.ts',
                'src/{components,composables,router,scene,stores,views}/**/__tests__/*.spec.ts',
              ],
              name: 'dom',
              setupFiles: ['src/__fixtures__/setupDom.ts'],
            },
          },
        ],
        root: fileURLToPath(new URL('./', import.meta.url)),
        testTimeout: 30_000,
      },
    }),
  ),
)

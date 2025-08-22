// 在瀏覽器環境執行遷移：以字串匯入 SQL，並以表格記錄已套用的 migration

// 以 Vite raw 匯入 SQL 檔案內容
// 注意：新增遷移時請一併在此加入 import 與 MIGRATIONS 清單
// 以 Vite 的 raw 匯入（型別為 string）。在非 Vite 環境可能需要額外宣告模組。
// 參考: https://vitejs.dev/guide/assets.html#importing-asset-as-string
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import MIG_0000 from './migrations/0000_polite_star_brand.sql?raw'
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import MIG_0001 from './migrations/0001_blue_vector.sql?raw'
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import MIG_0002 from './migrations/0002_last_sabretooth.sql?raw'

export type MigrationItem = {
  id: string
  sql: string
}

export const MIGRATIONS: MigrationItem[] = [
  { id: '0000_polite_star_brand', sql: MIG_0000 as string },
  { id: '0001_blue_vector', sql: MIG_0001 as string },
  { id: '0002_last_sabretooth', sql: MIG_0002 as string },
]

/**
 * 執行所有尚未套用的遷移（具備重入性）
 */
export async function runAllMigrations(
  executeSql: <T = unknown>(sql: string) => Promise<T>
): Promise<void> {
  // 1) 確保 migrations 追蹤表存在
  await executeSql(`
    CREATE TABLE IF NOT EXISTS "migrations" (
      "id" varchar(200) PRIMARY KEY,
      "applied_at" timestamp DEFAULT now()
    );
  `)

  // 2) 查詢既有的 migrations
  const applied = await executeSql<{ rows: { id: string }[] }[]>(
    'SELECT id FROM "migrations"'
  )
  const appliedIds = new Set((applied?.[0]?.rows ?? []).map(r => r.id))

  // 3) 依序執行尚未套用的 migration
  for (const migration of MIGRATIONS) {
    if (appliedIds.has(migration.id)) continue

    // 使用交易確保原子性
    await executeSql('BEGIN')
    try {
      await executeSql(migration.sql)
      await executeSql(
        `INSERT INTO "migrations" ("id") VALUES ('${migration.id.replace(/'/g, "''")}')`
      )
      await executeSql('COMMIT')
      console.log(`✓ Migration applied: ${migration.id}`)
    } catch (e) {
      await executeSql('ROLLBACK')
      console.error(`✗ Migration failed: ${migration.id}`, e)
      throw e
    }
  }
}

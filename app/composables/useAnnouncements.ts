import { eq } from 'drizzle-orm'
import type { Announcement, NewAnnouncement } from '~/database/schemas'

export const useAnnouncements = () => {
  const { db, isInitialized, drizzleSchema } = useDatabase()

  const { useAnnouncementMapState } = useStates()
  const allAnnouncementMap = useAnnouncementMapState()

  /**
   * 取得所有公告
   * 
   * @returns 公告列表
   */
  const fetchAll = async (): Promise<Announcement[]> => {
    if (!isInitialized.value || !db.value) return []
    const fetchedAnnouncements = await db.value!.select().from(drizzleSchema.announcements)
    allAnnouncementMap.value = fetchedAnnouncements.reduce((acc, announcement) => {
      acc[announcement.id] = announcement;
      return acc;
    }, {} as { [key: string]: Announcement });
    return fetchedAnnouncements
  }

  /**
   * 新增公告
   * 
   * @param newAnnouncement - 新增的公告資料
   * @returns 新增的公告ID
   */
  const add = async (newAnnouncement: NewAnnouncement): Promise<string | undefined> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    const resultAnnouncement = await db.value!.insert(drizzleSchema.announcements).values(newAnnouncement).returning()
    await fetchAll()
    return resultAnnouncement[0]?.id
  }

  /**
   * 更新公告
   * 
   * @param id - 公告ID
   * @param updatedAnnouncement - 更新的公告資料
   */
  const update = async (id: string, updatedAnnouncement: Partial<NewAnnouncement>): Promise<void> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    await db.value!.update(drizzleSchema.announcements).set(updatedAnnouncement).where(eq(drizzleSchema.announcements.id, id))
    await fetchAll()
  }

  /**
   * 刪除公告
   * 
   * @param id - 公告ID
   */
  const remove = async (id: string): Promise<void> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    await db.value!.delete(drizzleSchema.announcements).where(eq(drizzleSchema.announcements.id, id))
    await fetchAll()
  }

  return {
    allAnnouncementMap: computed(() => allAnnouncementMap.value),
    fetchAll,
    add,
    update,
    remove,
  }
}

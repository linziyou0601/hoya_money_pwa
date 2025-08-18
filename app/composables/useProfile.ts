import { eq } from 'drizzle-orm'
import type { NewProfile, Profile, UserPreferences } from '~/database/schemas'

export const useProfile = () => {
  const { db, isInitialized, drizzleSchema } = useDatabase()
  const { authUser } = useAuth()

  const { useCurrentProfileState } = useStates()
  const currentProfile = useCurrentProfileState()

  /**
   * 確保目前個人檔案存在，不存在則建立
   * 
   * @returns 目前個人檔案
   */
  const ensureProfile = async (): Promise<Profile> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    
    const targetUid = authUser.value?.uid || 'anon'
    const targetEmail = authUser.value?.email || 'anon@local'
    
    // 嘗試從資料庫找到個人檔案
    const existingProfile = await db.value.select().from(drizzleSchema.profile).where(eq(drizzleSchema.profile.id, targetUid)).limit(1)
    
    if (existingProfile.length > 0) {
      currentProfile.value = existingProfile[0]!
      return existingProfile[0]!
    }
    
    // 個人檔案不存在，建立新的
    const newProfile: NewProfile = {
      id: targetUid,
      email: targetEmail,
      displayName: authUser.value?.displayName || 'Anonymous',
      photoURL: authUser.value?.photoURL ?? null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    
    const resultProfile = await db.value.insert(drizzleSchema.profile).values(newProfile).returning()
    currentProfile.value = resultProfile[0]!
    return resultProfile[0]!
  }

  /**
   * 自動確保個人檔案存在並取得目前個人檔案
   * 
   * @returns 目前個人檔案
   */
  const getCurrentProfile = async (): Promise<Profile> => {
    if (!currentProfile.value) {
      await ensureProfile()
    }
    return currentProfile.value!
  }

  /**
   * 更新目前個人檔案
   * 
   * @param updatedProfile - 更新的個人檔案資料
   */
  const updateProfile = async (updatedProfile: Partial<NewProfile>): Promise<void> => {
    await ensureProfile() // 確保個人檔案存在
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    if (!currentProfile.value?.id) throw new Error('Current profile not found')
    
    const updated = await db.value.update(drizzleSchema.profile)
      .set({ ...updatedProfile, updatedAt: new Date() })
      .where(eq(drizzleSchema.profile.id, currentProfile.value.id))
      .returning()
    
    if (updated.length > 0) {
      currentProfile.value = updated[0]!
    }
  }


  /**
   * 更新個人檔案幣別
   * 
   * @param currency - 幣別
   */
  const updateCurrency = async (currency: string): Promise<void> => {
    await ensureProfile()
    if (!currentProfile.value) throw new Error('Current profile not found')
    const updatedPreferences = { ...currentProfile.value.preferences, currency } as UserPreferences
    await updateProfile({ preferences: updatedPreferences })
  }

  /**
   * 更新個人檔案語言
   * 
   * @param language - 語言
   */
  const updateLanguage = async (language: string): Promise<void> => {
    await ensureProfile()
    if (!currentProfile.value) throw new Error('Current profile not found')
    const updatedPreferences = { ...currentProfile.value.preferences, language } as UserPreferences
    await updateProfile({ preferences: updatedPreferences })
  }

  /**
   * 更新個人檔案主題
   * 
   * @param theme - 主題
   */
  const updateTheme = async (theme: string): Promise<void> => {
    await ensureProfile()
    if (!currentProfile.value) throw new Error('Current profile not found')
    const updatedPreferences = { ...currentProfile.value.preferences, theme } as UserPreferences
    await updateProfile({ preferences: updatedPreferences })
  }

  /**
   * 更新個人檔案是否顯示餘額
   * 
   * @param showBalance - 是否顯示餘額
   */
  const updateShowBalance = async (showBalance: boolean): Promise<void> => {
    await ensureProfile()
    if (!currentProfile.value) throw new Error('Current profile not found')
    const updatedPreferences = { ...currentProfile.value.preferences, showBalance } as UserPreferences
    await updateProfile({ preferences: updatedPreferences })
  }

  return {
    getCurrentProfile,
    getCurrency: computed(() => currentProfile.value?.preferences?.currency ?? 'TWD'),
    updateCurrency,
    getLanguage: computed(() => currentProfile.value?.preferences?.language ?? 'zh-TW'),
    updateLanguage,
    getTheme: computed(() => currentProfile.value?.preferences?.theme ?? 'light'),
    updateTheme,
    getShowBalance: computed(() => currentProfile.value?.preferences?.showBalance ?? true),
    updateShowBalance,
  }
}

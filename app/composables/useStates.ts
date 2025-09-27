import type {
  Account,
  Announcement,
  Category,
  Ledger,
  Periodic,
  Profile,
  Project,
  ReportCriterion,
  StatisticSetting,
  Subcategory,
  TxnDetail,
  TxnHeader,
} from "~/database/schemas"
import type { AuthUserLite } from "~/types/cloudStorage"
import type {
  GlobalLoadingData,
  GlobalNotifyData,
  GlobalYesNoData,
  GlobalSyncingData
} from "~/types/globalDialog"

export const useStates = () => {
  return {
    useAuthUserState: () => useState<AuthUserLite | null>('auth.user', () => ref<AuthUserLite | null>(null)),
    useAccessTokenState: () => useState<string | null>('auth.accessToken', () => ref<string | null>(null)),
    useIsAuthReadyState: () => useState<boolean>('auth.ready', () => ref(false)),
    useGlobalSyncingState: () => useState<GlobalSyncingData>('global.syncing', () => ref<GlobalSyncingData>({ show: false })),
    useGlobalLoadingState: () => useState<GlobalLoadingData>("global.loading", () => ref({})),
    useGlobalNotifyState: () => useState<GlobalNotifyData>("global.notify", () => ref({})),
    useGlobalYesNoState: () => useState<GlobalYesNoData>("global.yesNo", () => ref({})),
    useAppInitializedState: () => useState<boolean>("app.initialized", () => ref(false)),
    useRateMapState: () => useState<{ [key: string]: number }>("rateMap", (): { [key: string]: number } => ({})),
    useAppLockLockedState: () => useState<boolean>('app.lock.locked', () => ref(false)),
    useAppLockEnabledState: () => useState<boolean>('app.lock.enabled', () => ref(false)),
    useAppLockBiometricEnabledState: () => useState<boolean>('app.lock.biometric', () => ref(false)),
    useAppLockTimeoutMsState: () => useState<number>('app.lock.timeoutMs', () => ref(60_000)),
    useAppLockLastActiveAtState: () => useState<number>('app.lock.lastActiveAt', () => ref(Date.now())),
    useCurrentProfileState: () => useState<Profile | null>("profile.current", () => ref<Profile | null>(null)),
    useLedgerCurrentState: () => useState<Ledger | null>("ledger.current", () => ref<Ledger | null>(null)),
    useLedgerMapState: () => useState<{ [key: string]: Ledger }>("users.ledgers.map",  () => shallowRef<{ [key: string]: Ledger }>({})),
    useAccountMapState: () => useState<{ [key: string]: Account }>("accounts.map",  () => shallowRef<{ [key: string]: Account }>({})),
    useCategoryMapState: () => useState<{ [key: string]: Category }>("categories.map",  () => shallowRef<{ [key: string]: Category }>({})),
    useSubCategoryMapState: () => useState<{ [key: string]: Subcategory }>("subCategories.map",  () => shallowRef<{ [key: string]: Subcategory }>({})),
    useProjectMapState: () => useState<{ [key: string]: Project }>("projects.map",  () => shallowRef<{ [key: string]: Project }>({})),
    useTxnHeaderMapState: () => useState<{ [key: string]: TxnHeader }>("txnHeaders.map",  () => shallowRef<{ [key: string]: TxnHeader }>({})),
    useTxnDetailMapState: () => useState<{ [key: string]: TxnDetail }>("txnDetails.map",  () => shallowRef<{ [key: string]: TxnDetail }>({})),
    useTxnHeaderToDetailMapState: () => useState<{ [key: string]: TxnDetail[] }>("txnHeaderToDetails.map",  () => shallowRef<{ [key: string]: TxnDetail[] }>({})),
    usePeriodicMapState: () => useState<{ [key: string]: Periodic }>("periodics.map",  () => shallowRef<{ [key: string]: Periodic }>({})),
    useReportCriterionMapState: () => useState<{ [key: string]: ReportCriterion }>("reportCriteria.map",  () => shallowRef<{ [key: string]: ReportCriterion }>({})),
    useStatisticSettingMapState: () => useState<{ [key: string]: StatisticSetting }>("statisticSettings.map",  () => shallowRef<{ [key: string]: StatisticSetting }>({})),
    useAnnouncementMapState: () => useState<{ [key: string]: Announcement }>("announcements.map",  () => shallowRef<{ [key: string]: Announcement }>({})),
  }
}

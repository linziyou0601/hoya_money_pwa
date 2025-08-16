<template>
  <div ref="syncStatusIndicatorRef" class="sync-status-indicator" @click="handleClick">
    <div class="status-icon" :class="statusClass">
      {{ getSyncStatusIcon }}
    </div>
    <div class="status-text">
      {{ getSyncStatusText }}
    </div>
    
    <!-- 同步進度條 -->
    <div v-if="syncStatus.isSyncing" class="progress-bar">
      <div class="progress-fill"></div>
    </div>
    
    <!-- 同步選單 -->
    <div v-if="showMenu" class="sync-menu">
      <button 
        @click.stop="performSmartSync" 
        :disabled="syncStatus.isSyncing || !syncStatus.isOnline"
        class="menu-item"
      >
        🔄 自動同步
      </button>
      <button 
        @click.stop="performFullSync" 
        :disabled="syncStatus.isSyncing || !syncStatus.isOnline"
        class="menu-item"
      >
        🔄 完整同步
      </button>
      <div class="menu-divider"></div>
      <div class="menu-info">
        <div>網絡狀態: {{ syncStatus.isOnline ? '在線' : '離線' }}</div>
        <div v-if="syncStatus.lastSyncTime">
          上次同步: {{ formatTime(syncStatus.lastSyncTime) }}
        </div>
        <div v-if="syncStatus.syncError" class="error">
          錯誤: {{ syncStatus.syncError }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onClickOutside } from '@vueuse/core'

const {
  syncStatus,
  getSyncStatusText,
  getSyncStatusIcon,
  performFullSync,
  performSmartSync
} = useCrossDeviceSync()

const syncStatusIndicatorRef = ref<HTMLElement | null>(null)
const showMenu = ref(false)

const statusClass = computed(() => ({
  'status-syncing': syncStatus.value.isSyncing,
  'status-error': syncStatus.value.syncError,
  'status-offline': !syncStatus.value.isOnline,
  'status-success': syncStatus.value.lastSyncTime && !syncStatus.value.syncError
}))

const handleClick = () => {
  showMenu.value = !showMenu.value
}

const formatTime = (date: Date) => {
  return new Intl.DateTimeFormat('zh-TW', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
}

// 點擊外部關閉選單
onClickOutside(syncStatusIndicatorRef, () => {
  showMenu.value = false
})
</script>

<style scoped>
.sync-status-indicator {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--color-background-soft);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  user-select: none;
}

.sync-status-indicator:hover {
  background: var(--color-background-mute);
}

.status-icon {
  font-size: 16px;
  transition: transform 0.2s ease;
}

.status-icon.status-syncing {
  animation: spin 1s linear infinite;
}

.status-icon.status-error {
  color: var(--color-danger);
}

.status-icon.status-offline {
  opacity: 0.5;
}

.status-icon.status-success {
  color: var(--color-success);
}

.status-text {
  font-size: 12px;
  color: var(--color-text-secondary);
  white-space: nowrap;
}

.progress-bar {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: var(--color-background-mute);
  border-radius: 0 0 8px 8px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: var(--color-primary);
  width: 100%;
  animation: progress 1.5s ease-in-out infinite;
}

.sync-menu {
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: 8px;
  background: var(--color-background);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  z-index: 1000;
  min-width: 200px;
}

.menu-item {
  display: block;
  width: 100%;
  padding: 12px 16px;
  border: none;
  background: none;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.2s ease;
}

.menu-item:hover:not(:disabled) {
  background: var(--color-background-soft);
}

.menu-item:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.menu-divider {
  height: 1px;
  background: var(--color-border);
  margin: 8px 0;
}

.menu-info {
  padding: 12px 16px;
  font-size: 12px;
  color: var(--color-text-secondary);
  line-height: 1.4;
}

.menu-info .error {
  color: var(--color-danger);
  margin-top: 4px;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

@keyframes progress {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(100%); }
}
</style>
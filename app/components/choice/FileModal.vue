<template>
  <TemplateModal
    :icon="'i-heroicons-document-arrow-down-solid'"
    :title="$t('select.select_file')"
    :actions="[
      {
        label: $t('common.close'),
        icon: 'i-heroicons-x-circle-solid',
        color: 'gray',
        onClick: () => emit('close')
      },
    ]"
  >
    <template #content>
      <div class="flex flex-col gap-2">
        <div class="flex-1 flex flex-col gap-2 max-h-[calc(60dvh-4rem)] overflow-y-auto">
          <!-- Card -->
          <div
            v-for="fileMeta in fileMetas"
            :key="fileMeta.id"
            class="glass-sm rounded-xl p-4"
            @click="() => selectFileMeta(fileMeta)"
          >
            <div class="flex items-center gap-3">
              <UIcon name="i-heroicons-cloud-arrow-up-solid" class="w-10 h-10 text-muted" />
              <div>
                <p class="text-sm text-muted">{{ $t('other.data.backup_last_modified') }} {{ formatYYYYMMDDHHmmssText(getDateFromIsoString(fileMeta.modifiedTime)) }}</p>
                <p class="text-sm text-muted">{{ $t('other.data.backup_size') }} {{ formatFileSize(fileMeta.size) }}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </TemplateModal>
</template>

<script lang="ts" setup>
import type { FileMeta } from '~/types/cloudStorage';

// ---------- Properties ----------
interface Props {
  fileMetas: FileMeta[],
}

defineProps<Props>();

const emit = defineEmits<{
  'select': [fileMeta: FileMeta]
  'close': []
}>();

// ---------- Function ----------
/**
 * 選擇檔案
 * @param fileMeta 檔案
 */
const selectFileMeta = (fileMeta: FileMeta) => {
  emit('select', fileMeta)
}
</script>

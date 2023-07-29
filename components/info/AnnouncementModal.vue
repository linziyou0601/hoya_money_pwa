<template>
  <TemplateModal :top-modal="true" :modal-data="modalData">
    <div class="col-12 mx-0">
      <DynamicScroller
        :items="announcementItems"
        :min-item-size="54"
        page-mode
        class="scroller p-0 m-0"
      >
        <template v-slot="{ item, index, active }">
          <DynamicScrollerItem :item="item" :active="active" :data-index="index">
            <div class="row mx-0">
              <CardAnnouncement
                class="mb-2 cursor-pointer"
                :announcement="item"
                @click="() => selectedAnnouncement = item"
              />
            </div>
          </DynamicScrollerItem>
        </template>
      </DynamicScroller>
    </div>

    <!-- ------------------------------ Modal Area ------------------------------ -->
    <InfoAnnouncementItemModal
      v-if="selectedAnnouncement"
      :announcement="selectedAnnouncement"
      :on-close="() => selectedAnnouncement = null"
    />
  </TemplateModal>
</template>

<script lang="ts" setup>
import { DynamicScroller, DynamicScrollerItem } from "vue-virtual-scroller";
import "vue-virtual-scroller/dist/vue-virtual-scroller.css";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();
const { useDb } = useStates();
const db = useDb();

import Announcement from "~/models/db/eo/announcement";
import ModalData from "~/models/modal_data";

const props = withDefaults(
  defineProps<{
    onClose: () => void;
  }>(),
  {}
);

const modalData = computed(() =>
  new ModalData()
    .withTitle(t("title.setting.announcement"))
    .withIcon(["fas", "bell"])
    .withOnModalClose(props.onClose)
);

const selectedAnnouncement = ref<Announcement | null>(null);

const announcementItems: ComputedRef<Announcement[]> = computed(() =>
  db.value.announcementDao.getAll().map((item) =>
    item.withLocale(locale.value)
  )
);
</script>

<style lang="scss" scoped>
.about-text {
  word-wrap: break-word;
  word-break: break-word;
  white-space: pre-wrap;
}
</style>

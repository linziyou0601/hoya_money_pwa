<template>
  <div
    class="group-area"
    :class="{
      'group-area-border': item.children?.length > 0,
      'first-level': (currentDepth ?? 0) === 0,
      green: item.colorType === 'green',
      red: item.colorType === 'red',
      blue: item.colorType === 'blue',
    }"
  >
    <!-- -------------------- 標題、按鈕區 -------------------- -->
    <div>
      <div
        class="row justify-content-center align-items-center px-0 py-1 ms-2 me-3 mb-1"
      >
        <!-- ---------- 標題 ---------- -->
        <div class="col fs-h6 fw-500 p-0">
          <SlidableFontRow
            :text-style="`${
              !!!item.id ? 'text-primary' : 'text-content'
            } fw-500 cursor-pointer`"
            :content="item.name"
            @click="() => !readonly && (showEditableNameModal = true)"
          />
        </div>
        <!-- ---------- 刪除層級 ---------- -->
        <div
          v-if="!readonly && !!!item.id && (currentDepth ?? 0) > 0"
          class="col-auto text-end fs-h6 fw-500 ps-3 pe-0 cursor-pointer"
          @click="() => removeItem?.()"
        >
          <client-only>
            <font-awesome-icon :icon="['fas', 'folder-minus']" />
          </client-only>
        </div>
        <!-- ---------- 新增層級 ---------- -->
        <div
          v-if="!readonly && !!!item.id"
          class="col-auto text-end fs-h6 fw-500 ps-3 pe-0 cursor-pointer"
          @click="addHierarchy"
        >
          <client-only>
            <font-awesome-icon :icon="['fas', 'folder-plus']" />
          </client-only>
        </div>
        <!-- ---------- 選擇類別 ---------- -->
        <div
          v-if="reportCriterion.groupType === 'CATEGORY' && !readonly && !!!item.id"
          class="col-auto text-end fs-h6 fw-500 ps-3 pe-0 cursor-pointer"
          @click="showChooseCategoryModal = true"
        >
          <client-only>
            <font-awesome-icon :icon="['fas', 'shapes']" />
          </client-only>
        </div>
        <!-- ---------- 選擇帳戶 ---------- -->
        <div
          v-if="reportCriterion.groupType === 'ACCOUNT' && !readonly && !!!item.id"
          class="col-auto text-end fs-h6 fw-500 ps-3 pe-0 cursor-pointer"
          @click="showChooseAccountModal = true"
        >
          <client-only>
            <font-awesome-icon :icon="['fas', 'building-columns']" />
          </client-only>
        </div>
        <!-- ---------- 選擇顏色 ---------- -->
        <div
          v-if="!readonly && (currentDepth ?? 0) > 0"
          class="col-auto ps-3 pe-0 cursor-pointer"
          @click="switchColor"
        >
          <div class="color-picker" :class="item.colorType"></div>
        </div>
      </div>
    </div>
    <!-- -------------------- 子項目區 -------------------- -->
    <EditableReportCriterionList
      v-if="item.children?.length > 0"
      :readonly="readonly"
      :report-criterion="reportCriterion"
      :items="item.children"
      :current-depth="(currentDepth ?? 0) + 1"
      :remove-item-by-index="removeItemByIndex"
    />
  </div>

  <!-- ------------------------------ Modal Area ------------------------------ -->
  <!-- SubCategoryInputModal -->
  <TemplateModal
    v-if="showEditableNameModal"
    :modal-data="editableNameModalData"
  >
    <div class="col text-center">
      <InputWithTagRow>
        <input
          type="text"
          :placeholder="t('title.report.name')"
          v-model="item.name"
        />
      </InputWithTagRow>
    </div>
  </TemplateModal>

  <!-- ModelModal - Account -->
  <ChoiceMultiAccountModal
    v-if="showChooseAccountModal"
    :selected-account-ids="getSelectedIds()"
    :disabled-account-ids="getDisabledIds()"
    :on-confirmed="onConfirmMultiAccount"
    :on-close-modal="() => (showChooseAccountModal = false)"
  />

  <!-- ModelModal - Category -->
  <ChoiceMultiCategoryModal
    v-if="showChooseCategoryModal"
    :selected-category-ids="getSelectedIds()"
    :disabled-category-ids="getDisabledIds()"
    :on-confirmed="onConfirmMultiCategory"
    :on-close-modal="() => (showChooseCategoryModal = false)"
  />
</template>
  
<script lang="ts" setup>
import { useI18n } from "vue-i18n";
const { t } = useI18n();
const { useDb } = useStates();
const db = useDb();

import ReportGroupInterface from "~/models/db/report_group_interface";
import ReportCriterion from "~/models/db/report_criterion";
import ModalData from "~/models/modal_data";

// -------------------- 頁面全域 --------------------
const confirmMessageText = inject<Ref<string>>("confirmMessageText");

const props = withDefaults(
  defineProps<{
    readonly: boolean;
    reportCriterion: ReportCriterion;
    item: ReportGroupInterface;
    // recursive props
    currentDepth?: number;
    removeItem?: () => void;
  }>(),
  {}
);

// -------------------- 頁面資料 --------------------
const getSelectedIds: () => string[] = () => {
  return props.item.children.filter((c) => !!c.id).map((c) => c.id!);
};
const getDisabledIds: () => string[] = () => {
  const selectedIds: string[] = getSelectedIds();
  return props.reportCriterion
    .getSelectedIds()
    .filter((id) => !selectedIds.includes(id));
};

// -------------------- Name Input --------------------
const showEditableNameModal = ref(false);
const editableNameModalData = reactive(
  new ModalData()
    .withTitle(t("title.report.group"))
    .withIcon(["fas", "folder"])
    .withActions([
      {
        text: t("title.confirm"),
        style: "action-btn-primary",
        onClick: () => {
          showEditableNameModal.value = false;
        },
      },
    ])
);

// -------------------- Hierarchy Add/Remove --------------------
const removeItemByIndex = (index: number) => {
  props.item.children.splice(index, 1);
};
const addHierarchy = () => {
  if ((props.currentDepth ?? 0) >= 5) {
    confirmMessageText!.value = t("title.report.max_depth_limit");
    return;
  }
  props.item.children.push({
    name: `${props.item.name} - ${props.item.children.length + 1}`,
    colorType: props.item.colorType,
    children: [] as ReportGroupInterface[],
  } as ReportGroupInterface);
};

// -------------------- Open Choose Modal --------------------
// Account
const showChooseAccountModal = ref(false);
const onConfirmMultiAccount = (accountIds: string[]) => {
  showChooseAccountModal.value = false;

  // 整理要刪除的項目（倒序，避免刪除時順序錯誤）
  const toBeDeletedIndexes = props.item.children
    .map((c, index) => ({ id: c.id, index }))
    .filter((c) => !!c.id && !accountIds.includes(c.id))
    .map((c) => c.index)
    .reverse();
  // 整理要新增的項目
  const toBeAddedIds = accountIds.filter(
    (id) => !props.item.children.map((c) => c.id ?? "").includes(id)
  );
  // 刪除項目
  toBeDeletedIndexes.forEach((index) => props.item.children.splice(index, 1));
  // 新增項目
  props.item.children.push(
    ...toBeAddedIds.map((id) => {
      return {
        id: id,
        name: db.value.accountDao.get(id)!.name,
        colorType: props.item.colorType,
        children: [] as ReportGroupInterface[],
      } as ReportGroupInterface;
    })
  );
};

// Category
const showChooseCategoryModal = ref(false);
const onConfirmMultiCategory = (categoryIds: string[]) => {
  showChooseCategoryModal.value = false;

  // 整理要刪除的項目（倒序，避免刪除時順序錯誤）
  const toBeDeletedIndexes = props.item.children
    .map((c, index) => ({ id: c.id, index }))
    .filter((c) => !!c.id && !categoryIds.includes(c.id))
    .map((c) => c.index)
    .reverse();
  // 整理要新增的項目
  const toBeAddedIds = categoryIds.filter(
    (id) => !props.item.children.map((c) => c.id ?? "").includes(id)
  );
  // 刪除項目
  toBeDeletedIndexes.forEach((index) => props.item.children.splice(index, 1));
  // 新增項目
  props.item.children.push(
    ...toBeAddedIds.map((id) => {
      return {
        id: id,
        name: db.value.categoryDao.getName(id, t("title.record.no_sub_category")),
        colorType: props.item.colorType,
        children: [] as ReportGroupInterface[],
      } as ReportGroupInterface;
    })
  );
};


// -------------------- Color --------------------
const switchColor = () => {
  switch (props.item.colorType) {
    case "green":
      props.item.colorType = "red";
      break;
    case "red":
      props.item.colorType = "blue";
      break;
    case "blue":
      props.item.colorType = "green";
      break;
  }
};
</script>
  
<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .color-picker {
      width: 1rem;
      height: 1rem;
      border-radius: 50%;
      border: 1px solid rgba(map-get($colors, fg-content), 50%);

      &.green {
        background-color: map-get($colors, table-green-bg-total);
      }
      &.red {
        background-color: map-get($colors, table-red-bg-total);
      }
      &.blue {
        background-color: map-get($colors, table-blue-bg-total);
      }
    }

    .group-area {
      padding: 0;
      margin-left: 1rem;
      border-radius: 0.75rem;

      &.green {
        color: map-get($colors, table-green-fg-name);
        background-color: rgba(map-get($colors, table-green-bg-total), 30%);
      }
      &.red {
        color: map-get($colors, table-red-fg-name);
        background-color: rgba(map-get($colors, table-red-bg-total), 30%);
      }
      &.blue {
        color: map-get($colors, table-blue-fg-name);
        background-color: rgba(map-get($colors, table-blue-bg-total), 30%);
      }

      &.first-level {
        margin-left: 0;
        color: unset;
        background-color: unset;
      }
    }
    .group-area-border {
      //tertiary
      border-top: 1px solid rgba(map-get($colors, bg-neutral), 40%);
      border-bottom: 1px solid rgba(map-get($colors, bg-neutral), 40%);
      border-left: 1px solid rgba(map-get($colors, bg-neutral), 40%);

      &.first-level {
        border-right: 1px solid rgba(map-get($colors, bg-neutral), 40%);
      }
    }
  }
}
</style>

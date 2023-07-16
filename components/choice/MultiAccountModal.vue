<template>
  <TemplateModal :modal-data="modalData">
    <div class="col-12 mx-0">
      <div v-for="(account, index) in filteredAccounts" :key="index">
        <CardAccount
          class="mb-2 cursor-pointer"
          :class="{
            'selected-border': selectedAccountIds.includes(account.id ?? ''),
          }"
          :account="account"
          @click="() => onAccountSelected(account)"
        />
      </div>
    </div>
  </TemplateModal>
</template>
    
<script lang="ts" setup>
import { useI18n } from "vue-i18n";
const { t } = useI18n();
const { useDb } = useStates();
const db = useDb();

import ModalData from "~/models/modal_data";
import Account from "~/models/db/account";

const props = withDefaults(
  defineProps<{
    selectedAccountIds?: string[];
    disabledAccountIds?: string[];
    onConfirmed: (accountIds: string[]) => void;
    onCloseModal: () => void;
  }>(),
  {}
);

const selectedAccountIds = reactive<string[]>(
  (props.selectedAccountIds ?? []).filter((id) => !!db.value.accountDao.get(id))
);

const filteredAccounts = computed(() => {
  return Object.values(db.value.accountDao.getGrouped())
    .map((group) => group.data)
    .flat()
    .filter(
      (account) => !(props.disabledAccountIds ?? []).includes(account.id ?? "")
    );
});

// -------------------- Choose Modal --------------------
const modalData = reactive(
  new ModalData()
    .withTitle(t("dialog_title.choose_account"))
    .withIcon(["fas", "building-columns"])
    .withActions([
      {
        text: t("title.confirm"),
        style: "action-btn-primary",
        onClick: () => {
          props.onConfirmed(selectedAccountIds);
        },
      },
    ])
);

const onAccountSelected = (account: Account) => {
  if (selectedAccountIds.includes(account.id ?? "")) {
    selectedAccountIds.splice(selectedAccountIds.indexOf(account.id ?? ""), 1);
  } else {
    selectedAccountIds.push(account.id ?? "");
  }
};
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .selected-border {
      border: 2px solid rgba(map-get($colors, fg-primary), 50%) !important;
    }
  }
}
</style>

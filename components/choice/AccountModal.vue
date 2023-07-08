<template>
  <TemplateModal :modal-data="modalData">
    <div class="col-12 mx-0">
      <InputWithTagRow class="mb-2">
        <SlidableFontRow
          :text-style="'cursor-pointer'"
          :content="accountGroupTextFilter(accountGroup)"
          @click="openChooseAccountGroupModal"
        />
      </InputWithTagRow>
    </div>
    <div class="col-12 mx-0">
      <div v-for="(account, index) in groupedAccountList" :key="index">
        <CardAccount
          class="mb-2 cursor-pointer"
          :account="account"
          :selected-date="selectedDate"
          @click="
            () =>
              modalData.onItemSelected({
                value: account.id,
                text: account.name,
              })
          "
        />
      </div>
    </div>

    <!-- ------------------------------ Modal Area ------------------------------ -->
    <!-- ChooseModal -->
    <ChoiceModal v-if="showChooseModal" :modal-data="choiceModalData" />
  </TemplateModal>
</template>
    
<script lang="ts" setup>
import Utils from "~/models/utils";
import JsonDataBundle from "~/models/json_data_bundle";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();
const { useAppDataBundle } = useStates();
const appDataBundle = useAppDataBundle();

import ModalData from "~/models/modal_data";
import Account from "~/models/db/account";
import ChoiceItem from "~/models/choice_item";
import AccountGroupItem from "~/models/account_group_item";

const props = withDefaults(
  defineProps<{
    selectedDate?: Date;
    onItemSelected: (account: Account) => void;
    onCloseModal: () => void;
  }>(),
  {}
);

const accountGroupKeys = Object.keys(appDataBundle.value.getGroupedAccounts());
const accountGroup: Ref<string> = ref(accountGroupKeys[0] ?? "現金");
const groupedAccountList: ComputedRef<Account[]> = computed(() => {
  return (
    appDataBundle.value.getGroupedAccounts()[accountGroup.value]?.data ?? []
  );
});

// -------------------- Choose Data List --------------------
const accountGroupItems: ComputedRef<AccountGroupItem[]> = computed(() => {
  return Object.values(JsonDataBundle.accountGroupItemMap)
    .map((item) => item.withLocale(locale.value))
    .filter((item) => !item.sysType)
    .filter((item) => accountGroupKeys.includes(item.value));
});

// -------------------- Choose Modal --------------------
//  ----- account -----
const modalData = reactive(
  new ModalData()
    .withTitle(t("dialog_title.choose_account"))
    .withIcon(["fas", "building-columns"])
    .withOnItemSelected((item: ChoiceItem) => {
      const account: Account | undefined = groupedAccountList.value.find(
        (account) => account.id === item.value
      );
      if (account === undefined) return;
      props.onItemSelected(account ?? null);
    })
    .withOnModalClose(() => {
      props.onCloseModal();
    })
);
//  ----- account group -----
const choiceModalData = reactive(new ModalData());
const showChooseModal = ref(false);

// -------------------- Open Choose Modal --------------------
const openChooseAccountGroupModal = () => {
  choiceModalData
    .withIcon(["fas", "layer-group"])
    .withTitle(t("dialog_title.choose_group"))
    .withItems(accountGroupItems.value)
    .withOnItemSelected((item) => {
      accountGroup.value = item.value ?? accountGroup.value;
      showChooseModal.value = false;
    })
    .withOnModalClose(() => (showChooseModal.value = false))
    .withSearches("")
    .withShowSearch(true);
  showChooseModal.value = true;
};

// -------------------- Text Formatter --------------------
const accountGroupTextFilter: (value: string) => string = (value: string) => {
  return Utils.accountGroupTextFilter(accountGroupItems.value, value);
};
</script>

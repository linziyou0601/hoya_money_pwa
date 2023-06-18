<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppHeader :header-icons="headerButtonList" />
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 m-0 px-2 py-3 list-view">
      <div class="col-12 p-0 m-0">
        <div
          v-for="[accountGroup, accountValue] in Object.entries(
            appDataBundle.getGroupedAccounts()
          )"
          :key="accountGroup"
        >
          <div class="row mx-3 mb-1">
            <div class="col fs-h6 fw-500 text-secondary p-0">
              {{ accountGroupTextFilter(accountGroup) }} ({{
                accountValue.amount
              }})
            </div>
          </div>
          <draggable
            class="row mx-0 mb-1 g-1"
            v-model="accountValue.data"
            delay="200"
            @change="doMoveAccountOrder"
            item-key="id"
          >
            <template #item="{ element }">
              <div class="col-12 col-md-6">
                <CardAccount
                  class="mb-1 cursor-pointer"
                  :account="element"
                  @click="() => openEditAccountModal(element)"
                />
              </div>
            </template>
          </draggable>
        </div>
      </div>
      <CardBottomPlaceholder />
    </div>

    <!-- Footer -->
    <div class="footer d-block d-md-none">
      <AppFooter />
    </div>

    <!-- ------------------------------ Modal Area ------------------------------ -->
    <!-- EditiableAccountModal -->
    <EditableModal
      v-if="showEditiableAccountModal"
      :title="
        t(!!currentAccount.id ? 'title.account.edit' : 'title.account.create')
      "
      :deleteBtn="!!currentAccount.id"
      @submit="doSubmitAccount"
      @delete="openConfirmDeleteAccountModal"
      @close-modal="closeEditiableAccountModal"
    >
      <EditableAccountSlot :account="currentAccount" />
    </EditableModal>

    <!-- ConfirmDeleteAccountModal -->
    <MessageModal
      v-if="showConfirmDeleteAccountModal"
      :message="t('message.confirm_delete_account')"
      :modal-data="confirmDeleteAccountModalData"
    />
  </div>
</template>

<script lang="ts" setup>
definePageMeta({
  middleware: ["auth"],
});

import Utils from "~/models/utils";
import JsonDataBundle from "~/models/json_data_bundle";
import draggable from "vuedraggable";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();
const { useApiPost } = useApi();
const { useFirebaseUser, useAppDataBundle } = useStates();
const firebaseUser = useFirebaseUser();
const appDataBundle = useAppDataBundle();

import AppDataBundle from "~/models/app_data_bundle";
import ModalData from "~/models/modal_data";
import HeaderIcon from "~/models/header_icon";
import Account from "~/models/account";
import AccountGroupItem from "~/models/account_group_item";

const confirmMessageText = inject<Ref<string>>("confirmMessageText");
const showLoadingModal = inject<Ref<boolean>>("showLoadingModal");

// -------------------- 取得所有資料 --------------------
const doGetAllData = async () => {
  appDataBundle.value.getAllDataFromDb(
    useApiPost(AppDataBundle.API_GET_ALL_DATA, {})
  );
};

// -------------------- 拖動排序 --------------------
const doMoveAccountOrder = async (event: any) => {
  if (!event.moved) return;
  appDataBundle.value.updateGroupedAccountOrder(
    event.moved.element.id,
    event.moved.oldIndex,
    event.moved.newIndex
  );
  // 更新排序
  showLoadingModal!.value = true;
  await useApiPost(Account.API_UPDATE_ORDER, {
    accounts: appDataBundle.value.accounts.map((account) =>
      account.putUid(firebaseUser.value?.uid).toJson()
    ),
  });
  showLoadingModal!.value = false;
};

// -------------------- Choose Data List --------------------
const accountGroupItems: AccountGroupItem[] = Object.values(
  JsonDataBundle.accountGroupItemMap
).map((item) => item.withLocale(locale.value));

// -------------------- Text Formatter --------------------
const accountGroupTextFilter: (value: string) => string = (value: string) => {
  return Utils.accountGroupTextFilter(accountGroupItems, value);
};

// -------------------- 建立/編輯帳戶 --------------------
const currentAccount = reactive<Account>(new Account());
const showEditiableAccountModal = ref(false);
const closeEditiableAccountModal = () => {
  showEditiableAccountModal.value = false;
};
const openCreateAccountModal = () => {
  currentAccount.cloneFrom(new Account());
  showEditiableAccountModal.value = true;
};
const openEditAccountModal = (account: Account) => {
  currentAccount.cloneFrom(account);
  showEditiableAccountModal.value = true;
};
const doSubmitAccount = async () => {
  // 檢查資料
  const message = currentAccount.validate(t);
  if (message) return (confirmMessageText!.value = message);
  // 建立/編輯帳戶
  showLoadingModal!.value = true;
  await useApiPost(Account.API_UPSERT, {
    account: currentAccount.putUid(firebaseUser.value?.uid).toJson(),
  });
  // 重新取得所有資料
  doGetAllData();
  showLoadingModal!.value = false;
  showEditiableAccountModal.value = false;
};

// -------------------- 確認刪除帳戶視窗 --------------------
const showConfirmDeleteAccountModal = ref(false);
const closeConfirmDeleteAccountModal = () => {
  showConfirmDeleteAccountModal.value = false;
};
const openConfirmDeleteAccountModal = () => {
  showConfirmDeleteAccountModal.value = true;
};
const doDeleteAccount = async () => {
  // 刪除帳戶
  showLoadingModal!.value = true;
  await useApiPost(Account.API_DELETE, {
    account: currentAccount.putUid(firebaseUser.value?.uid).toJson(),
  });
  // 重新取得所有資料
  doGetAllData();
  showLoadingModal!.value = false;
  showEditiableAccountModal.value = false;
  showConfirmDeleteAccountModal.value = false;
};
const confirmDeleteAccountModalData = computed(() =>
  new ModalData()
    .withTitle(t("title.confirm"))
    .withIcon(["fas", "exclamation-triangle"])
    .withActions([
      {
        text: t("title.cancel"),
        style: "action-btn-primary",
        onClick: closeConfirmDeleteAccountModal,
      },
      {
        text: t("title.confirm"),
        style: "action-btn-accent",
        onClick: doDeleteAccount,
      },
    ])
);

// -------------------- Header List --------------------
const headerButtonList: HeaderIcon[] = [
  {
    icon: ["fas", "plus"],
    onClick: openCreateAccountModal,
  },
  {
    icon: ["fas", "arrows-rotate"],
    onClick: doGetAllData,
  },
];
</script>

<style lang="scss" scoped>
.list-view {
  height: calc(100dvh - 150px);
  overflow-y: auto;
}
</style>

<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppHeader :header-icons="headerButtonList" />
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 m-0 p-2">
      <div>
        <h1>Hello World {{ currentAccount.name }}</h1>
        <AppAlert> This is an auto-imported component. </AppAlert>
        <div v-for="(account, index) in accounts" :key="index" @click="onEditCurrentAccount(account)">
          {{  JSON.stringify(account) }}
        </div>
      </div>
      <div>
        <div class="text-primary">primary</div>
        <div class="text-secondary">secondary</div>
        <div class="text-accent">accent</div>
        <div class="text-warning">secondary</div>
        <div class="text-info">info</div>
        <div class="text-content">content</div>
        <div class="text-gray">gray</div>
      </div>
    </div>

    <!-- Footer -->
    <div class="d-flex d-md-none row m-0">
      <AppFooter />
    </div>

    <!-- EditiableAccountModal -->
    <EditableModal
      v-if="showEditiableAccountModal"
      :title="t(!!currentAccount.id ? 'function.edit_account': 'function.create_account')"
      :deleteBtn="!!currentAccount.id"
      @submit="doSubmitCurrentAccount"
      @delete="doDeleteCurrentAccount"
      @close-modal="closeEditiableAccountModal"
    >
      <EditableAccount
        :account="currentAccount"
      />
    </EditableModal>
  </div>
</template>

<script lang="ts" setup>
import { useI18n } from "vue-i18n";
const { t } = useI18n();

const { useFirebaseUser } = useStates();
const firebaseUser = useFirebaseUser();

import HeaderIcon from "~/models/header_icon";
import Account from "~/models/account";

const { useApiPost } = useApi();

// -------------------- 取得所有帳戶 --------------------
const accounts: Account[] = reactive([]);
const doGetAllAccounts = async () => {
  const result = await useApiPost(Account.API_GET_ALL, {});
  if (!result.message) {
    console.log(result.data)
    accounts.length = 0;
    accounts.push(...result.data.map((item: any) => Account.fromJson(item)));
  }
};

// -------------------- 建立/編輯帳戶 --------------------
const currentAccount = reactive<Account>(new Account());
const showEditiableAccountModal = ref(false);
const closeEditiableAccountModal = () => {
  showEditiableAccountModal.value = false;
};
const onCreateCurrentAccount = () => {
  currentAccount.cloneFrom(new Account());
  showEditiableAccountModal.value = true;
};
const onEditCurrentAccount = (account: Account) => {
  currentAccount.cloneFrom(account);
  showEditiableAccountModal.value = true;
};
const doSubmitCurrentAccount = async () => {
  await useApiPost(Account.API_UPSERT, { 
    account: currentAccount.putUid(firebaseUser.value?.uid).toJson()
  });
  showEditiableAccountModal.value = false;
};
const doDeleteCurrentAccount = async () => {
  await useApiPost(Account.API_DELETE, { 
    account: currentAccount.putUid(firebaseUser.value?.uid).toJson()
  });
  showEditiableAccountModal.value = false;
};

// -------------------- Header List --------------------
const headerButtonList: HeaderIcon[] = [
  {
    icon: ["fas", "plus"],
    onClick: onCreateCurrentAccount,
  },
  {
    icon: ["fas", "arrows-rotate"],
    onClick: doGetAllAccounts,
  },
];
</script>

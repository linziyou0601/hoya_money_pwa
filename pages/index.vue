<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppHeader />
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 m-0 p-2">
      <div>
        <h1>Hello World {{ currentAccount.name }}</h1>
        <AppAlert> This is an auto-imported component. </AppAlert>

        Counter: {{ counter }}
        <button @click="counter++" class="btn btn-primary">+</button>
        <button @click="counter--">-</button>
        <button @click="showEditiableAccountModal = true">-</button>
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
    <div v-if="showEditiableAccountModal">
      <EditableModal
        :title="t('function.create_account')"
        :deleteBtn="false"
        @submit="doSubmitCurrentAccount"
        @delete="doDeleteCurrentAccount"
        @close-modal="closeEditiableAccountModal"
      >
        <EditableAccount
          :account="currentAccount"
        />
      </EditableModal>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { useI18n } from "vue-i18n";
const { t } = useI18n();

import Account from "~/models/account";
const counter = useState("counter", () => Math.round(Math.random() * 1000));
const { useApiPost } = useApi();

// 取得所有帳戶
const accounts: Account[] = reactive([]);
const result = await useApiPost("/account/get_all", {});
if (!result.message) {
  console.log(result.data)
  accounts.length = 0;
  accounts.push(...result.data);
}

// 建立/編輯帳戶
const currentAccount = reactive<Account>(new Account());
const showEditiableAccountModal = ref(false);
const doSubmitCurrentAccount = () => {
  showEditiableAccountModal.value = false;
  console.log(currentAccount)
};
const doDeleteCurrentAccount = () => {
  showEditiableAccountModal.value = false;
};
const closeEditiableAccountModal = () => {
  showEditiableAccountModal.value = false;
};
</script>

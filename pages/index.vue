<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppHeader />
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 m-0 p-2">
      <div>
        <h1>Hello World {{ content }}</h1>
        <AppAlert> This is an auto-imported component. </AppAlert>

        Counter: {{ counter }}
        <button @click="counter++" class="btn btn-primary">+</button>
        <button @click="counter--">-</button>
        <button @click="showEditiableAccountModal = true">-</button>
      </div>
    </div>

    <!-- Footer -->
    <div class="d-flex d-md-none row m-0">
      <AppFooter />
    </div>

    <!-- CreateEditiableAccountModal -->
    <div v-if="showEditiableAccountModal">
      <EditableModal
        :title="$t('function.create_account')"
        :deleteBtn="false"
        @submit="closeEditiableAccountModal"
        @delete="closeEditiableAccountModal"
        @close-modal="closeEditiableAccountModal"
      >
        <EditableAccount
          :content="content"
          @update-content="content = $event.target.value"
        />
      </EditableModal>
    </div>
  </div>
</template>

<script lang="ts" setup>
const counter = useState("counter", () => Math.round(Math.random() * 1000));
const { useApiPost } = useApi();

// 取得所有帳戶
const account = ref(null);
const result = await useApiPost("/account/get_all", {});
if (!result.message) {
  account.value = result.data;
}

// 建立帳戶
const content = ref("");
const showEditiableAccountModal = ref(false);
const submitEditiableAccountModal = () => {
  showEditiableAccountModal.value = false;
};
const deleteEditiableAccountModal = () => {
  showEditiableAccountModal.value = false;
};
const closeEditiableAccountModal = () => {
  showEditiableAccountModal.value = false;
};
</script>

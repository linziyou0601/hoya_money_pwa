<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppHeader
        class="d-block d-md-none"
        :on-back-click="() => navigateTo('/setting')"
      />
      <AppHeader class="d-none d-md-block" />
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 m-0 px-2 py-4">
      <div>
        <h1>Periodic Event</h1>
        <AppAlert> This is an Periodic Event page </AppAlert>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
definePageMeta({
  middleware: ["auth"]
})
</script>

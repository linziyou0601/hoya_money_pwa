<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppHeader />
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 m-0 px-2 py-4">
      <div>
        <h1>Project</h1>
        <AppAlert> This is an Project page </AppAlert>
      </div>
    </div>

    <!-- Footer -->
    <div class="d-flex d-md-none row m-0">
      <AppFooter />
    </div>
  </div>
</template>

<script lang="ts" setup>
definePageMeta({
  middleware: ["auth"]
})
</script>

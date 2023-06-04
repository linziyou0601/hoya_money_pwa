<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppHeader />
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 m-0 p-2">
      <div>
        <h1>Hello World</h1>
        <AppAlert> This is an auto-imported component. </AppAlert>

        Counter: {{ counter }}
        <button @click="counter++" class="btn btn-primary">+</button>
        <button @click="counter--">-</button>
      </div>
    </div>

    <!-- Footer -->
    <div class="d-flex d-md-none row m-0">
      <AppFooter />
    </div>
  </div>
</template>

<script lang="ts" setup>
const counter = useState("counter", () => Math.round(Math.random() * 1000));
</script>

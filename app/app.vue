<template>
  <UApp>
    <div>
      <NuxtRouteAnnouncer />
      <NuxtPage />
    </div>
  </UApp>
  <DialogLoadingModal />
  <DialogNotifyModal />
  <DialogYesNoModal />
</template>

<script setup>
import { useHead } from '#app';

useHead({
  bodyAttrs: {
    class: 'bg-mesh'
  }
});
</script>
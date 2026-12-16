<script setup lang="ts">
/** 最外層的元件：畫出目前的路由，網頁的標題與語言照目前的頁面與語系 */

import { RouterView } from 'vue-router'

import { useDocumentHead } from '@/composables/useDocumentHead'

// 網頁的標題與 html 的 lang
useDocumentHead()
</script>

<template>
  <RouterView />
</template>

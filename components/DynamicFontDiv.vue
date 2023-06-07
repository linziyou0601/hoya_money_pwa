<template>
  <div ref="dynamicFontDivEl">
    <slot />
  </div>
</template>

<script lang="ts" setup>
const { resizeDynamicFont } = useAutoScale();

/* ---------- 偵測slot是否有變化 ---------- */
const dynamicFontDivEl = ref();
const mutationObserver: Ref<MutationObserver | null> = ref(null);

onMounted(() => {
  mutationObserver.value = new MutationObserver(resizeDynamicFont);
  mutationObserver.value.observe(dynamicFontDivEl.value, {
    attributes: true,
    childList: true,
    characterData: true,
    subtree: true,
  });

  resizeDynamicFont();
});

onUnmounted(() => {
    mutationObserver.value?.disconnect();
});
</script>

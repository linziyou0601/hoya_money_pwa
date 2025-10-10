<template>
  <SimpleLayout>
    <template #header-left>
      <!-- Title -->
      <div class="flex items-center">
        <slot name="header-left" />
      </div>
    </template>

    <template #header-right> 
      <!-- Actions -->
      <div class="flex items-center gap-2">
        <!-- Language Selector -->
        <LanguageSelector />
        
        <!-- Theme Toggle -->
        <ColorModeButton />

        <!-- Custom Actions -->
        <slot name="header-right" />
      </div>
    </template>

    <template #main>
      <slot name="main" />
    </template>

    <template #footer-left> 
      <div class="flex items-center gap-4 mb-4 md:mb-0">
        <NuxtLink v-if="!hiddenFooterLinks.includes('home')" to="/" class="text-muted hover:text-primary-600 dark:hover:text-primary-500 transition-colors">
          {{ $t('common.home') }}
        </NuxtLink>
        <NuxtLink v-if="!hiddenFooterLinks.includes('guide')" to="/guide" class="text-muted hover:text-primary-600 dark:hover:text-primary-500 transition-colors">
          {{ $t('guide.title') }}
        </NuxtLink>
        <NuxtLink v-if="!hiddenFooterLinks.includes('privacy')" to="/privacy" class="text-muted hover:text-primary-600 dark:hover:text-primary-500 transition-colors">
          {{ $t('privacy.title') }}
        </NuxtLink>
        <NuxtLink v-if="!hiddenFooterLinks.includes('terms')" to="/terms" class="text-muted hover:text-primary-600 dark:hover:text-primary-500 transition-colors">
          {{ $t('terms.title') }}
        </NuxtLink>
      </div>
    </template>
  </SimpleLayout>
</template>

<script lang="ts" setup>
interface Props {
  hiddenFooterLinks?: ('home' | 'guide' | 'privacy' | 'terms')[]
}

withDefaults(defineProps<Props>(), {
  hiddenFooterLinks: () => []
})
</script>

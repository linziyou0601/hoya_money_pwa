<template>
  <SimpleLayout>
    <template #header-left>
      <HeaderLogo />
    </template>

    <template #header-right> 
      <!-- Actions -->
      <div class="flex items-center gap-4">
        <!-- Language Selector -->
        <LanguageSelector />
        
        <!-- Theme Toggle -->
        <ColorModeButton />
      </div>
    </template>

    <template #main>
      <div class="max-w-4xl mx-auto text-center pt-8 flex flex-col gap-12">
        <!-- Hero Section -->
        <div>
          <div class="text-4xl md:text-5xl font-bold mb-6">
            {{ $t('welcome.title') }}
          </div>
          <p class="text-lg text-muted mb-8 max-w-2xl mx-auto">
            {{ $t('welcome.description') }}
          </p>
          
          <!-- CTA Buttons -->
          <div class="flex flex-col sm:flex-row gap-4 justify-center">
            <UButton 
              size="lg" 
              variant="solid" 
              color="primary"
              @click="handleLogin"
            >
              <UIcon name="i-heroicons-rocket-launch-solid" class="w-5 h-5 mr-2" />
              {{ $t('welcome.get_started') }}
            </UButton>
            
            <UButton 
              size="lg"
              variant="outline" 
              class="glass bg-white/20 dark:bg-black/10"
              @click="scrollToFeatures"
            >
              <UIcon name="i-heroicons-information-circle-solid" class="w-5 h-5 mr-2" />
              {{ $t('welcome.learn_more') }}
            </UButton>
          </div>
        </div>

        <!-- Features Section -->
        <div id="features">
          <h3 class="text-2xl font-bold mb-8">
            {{ $t('about.features') }}
          </h3>
          
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div class="glass-sm rounded-xl p-6 text-center">
              <div class="w-12 h-12 bg-amount-primary rounded-lg flex items-center justify-center mx-auto mb-4">
                <UIcon name="i-heroicons-shield-check-solid" class="w-6 h-6 text-white" />
              </div>
              <h4 class="font-semibold mb-2">{{ $t('features.privacy.title') }}</h4>
              <p class="text-sm text-muted">{{ $t('features.privacy.description') }}</p>
            </div>
            
            <div class="glass-sm rounded-xl p-6 text-center">
              <div class="w-12 h-12 bg-amount-success rounded-lg flex items-center justify-center mx-auto mb-4">
                <UIcon name="i-heroicons-chart-bar-solid" class="w-6 h-6 text-white" />
              </div>
              <h4 class="font-semibold mb-2">{{ $t('features.analytics.title') }}</h4>
              <p class="text-sm text-muted">{{ $t('features.analytics.description') }}</p>
            </div>
            
            <div class="glass-sm rounded-xl p-6 text-center">
              <div class="w-12 h-12 bg-amount-warning rounded-lg flex items-center justify-center mx-auto mb-4">
                <UIcon name="i-heroicons-device-phone-mobile-solid" class="w-6 h-6 text-white" />
              </div>
              <h4 class="font-semibold mb-2">{{ $t('features.responsive.title') }}</h4>
              <p class="text-sm text-muted">{{ $t('features.responsive.description') }}</p>
            </div>
            
            <div class="glass-sm rounded-xl p-6 text-center">
              <div class="w-12 h-12 bg-amount-neutral rounded-lg flex items-center justify-center mx-auto mb-4">
                <UIcon name="i-heroicons-cloud-arrow-up-solid" class="w-6 h-6 text-white" />
              </div>
              <h4 class="font-semibold mb-2">{{ $t('features.backup.title') }}</h4>
              <p class="text-sm text-muted">{{ $t('features.backup.description') }}</p>
            </div>
          </div>
        </div>

        <!-- Demo Section -->
        <div>
          <h3 class="text-2xl font-bold mb-8">
            {{ $t('welcome.demo_title') }}
          </h3>
          
          <div class="glass-sm rounded-xl p-6">
            <img :src="imagePath" alt="demo" class="w-full h-full object-cover rounded-xl border border-neutral-800/5 dark:border-white/5">
          </div>
        </div>
      </div>
    </template>

    <template #footer-left> 
      <div class="flex items-center gap-4 mb-4 md:mb-0">
        <NuxtLink to="/guide" class="text-muted hover:text-primary-600 dark:hover:text-primary-500 transition-colors">
          {{ $t('guide.title') }}
        </NuxtLink>
        <NuxtLink to="/privacy" class="text-muted hover:text-primary-600 dark:hover:text-primary-500 transition-colors">
          {{ $t('privacy.title') }}
        </NuxtLink>
        <NuxtLink to="/terms" class="text-muted hover:text-primary-600 dark:hover:text-primary-500 transition-colors">
          {{ $t('terms.title') }}
        </NuxtLink>
      </div>
    </template>
  </SimpleLayout>
</template>

<script lang="ts" setup>

const colorMode = useColorMode()
const imagePath = computed(() => {
  return `/guide/main_screen_shot_${colorMode.value}.jpeg`
})

// 頁面元資料
definePageMeta({
  layout: false
})

// 方法
/**
 * 滾動到功能介紹區塊
 * 
 * @description 平滑滾動到頁面的功能介紹部分
 * @returns {void}
 * 
 * @example
 * ```typescript
 * scrollToFeatures() // 滾動到 #features 元素
 * ```
 */
const scrollToFeatures = (): void => {
  const element = document.getElementById('features')
  if (element) {
    element.scrollIntoView({ behavior: 'smooth' })
  }
}

/**
 * 處理登入動作
 * 
 * @description 處理使用者登入，目前直接導向 dashboard 頁面
 * @returns {Promise<void>} 導航 Promise
 * 
 * @example
 * ```typescript
 * await handleLogin() // 導向到 dashboard
 * ```
 * 
 * @todo 後續整合實際的登入邏輯 (Firebase Auth, OAuth 等)
 */
const handleLogin = async (): Promise<void> => {
  // 這裡後續會整合實際的登入邏輯
  await navigateTo('/dashboard')
}
</script>
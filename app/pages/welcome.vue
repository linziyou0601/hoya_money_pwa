<template>
  <SimpleLayout>
    <template #header-left>
      <!-- Logo -->
      <div class="flex items-center gap-4">
        <div class="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
          <UIcon name="i-heroicons-banknotes-solid" class="w-6 h-6 text-white" />
        </div>
        <div>
          <h1 class="text-xl font-bold">Hoya Money</h1>
          <p class="text-sm text-muted">{{ $t('about.subtitle') }}</p>
        </div>
      </div>
    </template>

    <template #header-right> 
      <!-- Actions -->
      <div class="flex items-center gap-4">
        <!-- Language Selector -->
        <LanguageSelector />
        
        <!-- Theme Toggle -->
        <ColorModeButton />
        
        <!-- Login Button -->
        <UButton variant="solid" color="primary" @click="handleLogin">
          <UIcon name="i-heroicons-arrow-right-on-rectangle-solid" class="w-4 h-4 mr-2" />
          {{ $t('common.sign_in') }}
        </UButton>
      </div>
    </template>

    <template #main>
      <div class="max-w-4xl mx-auto text-center pt-8">
        <!-- Hero Section -->
        <div class="mb-12">
          <h2 class="text-4xl md:text-5xl font-bold mb-4">
            {{ $t('welcome.title') }}
          </h2>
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
        <div id="features" class="mb-12">
          <h3 class="text-2xl font-bold mb-8">
            {{ $t('about.features') }}
          </h3>
          
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div class="glass-sm rounded-xl p-6 text-center">
              <div class="w-12 h-12 bg-amount-info rounded-lg flex items-center justify-center mx-auto mb-4">
                <UIcon name="i-heroicons-shield-check-solid" class="w-6 h-6 text-white" />
              </div>
              <h4 class="font-semibold mb-2">{{ $t('features.privacy.title') }}</h4>
              <p class="text-sm text-muted">{{ $t('features.privacy.description') }}</p>
            </div>
            
            <div class="glass-sm rounded-xl p-6 text-center">
              <div class="w-12 h-12 bg-amount-positive rounded-lg flex items-center justify-center mx-auto mb-4">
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
        <div class="mb-12">
          <h3 class="text-2xl font-bold mb-8">
            {{ $t('welcome.demo_title') }}
          </h3>
          
          <div class="glass-sm rounded-xl p-6">
            <div class="aspect-video flex items-center justify-center rounded-xl bg-black/5 dark:bg-white/5">
              <div class="text-center">
                <UIcon name="i-heroicons-play-circle-solid" class="w-16 h-16 mx-auto mb-4" />
                <p class="text-muted">{{ $t('welcome.demo_placeholder') }}</p>
              </div>
            </div>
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
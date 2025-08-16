<template>
  <div class="min-h-screen flex flex-col">
    <!-- Header -->
    <header class="sticky top-0 z-100 glass">
      <div class="container mx-auto px-4 py-4">
        <div class="flex items-center justify-between">
          <slot name="header-left" />
          <slot name="header-center" />
          <slot name="header-right" />
        </div>
      </div>
    </header>

    <main class="flex-1 flex items-center justify-center p-4">
      <slot name="main" />
    </main>

    <!-- Footer -->
    <footer class="border-t border-white/20 dark:border-white/10 py-8">
      <div class="container mx-auto px-4">
        <div class="flex flex-col md:flex-row justify-between items-center">
          <slot name="footer-left" />          
          <div class="text-muted text-sm">
            © 2023 Hoya Money. {{ $t('footer.rights_reserved') }}
          </div>
        </div>
      </div>
    </footer>
  </div>
</template>

<script lang="ts" setup>

</script>
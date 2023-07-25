// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  ssr: false,
  app: {
    head: {
      charset: 'utf-8',
      viewport: 'width=device-width, initial-scale=1',
      link: [
        { rel: "icon", type: "image/png", href: "/favicon.ico" },
        { rel: 'stylesheet', href: 'https://cdn.jsdelivr.net/npm/bootstrap@5.2.3/dist/css/bootstrap.min.css' },
        { rel: 'script', href: 'https://cdn.jsdelivr.net/npm/bootstrap@5.2.3/dist/css/bootstrap.min.css', crossorigin: 'anonymous' }
      ],
    },
  },
  css: [
    '@fortawesome/fontawesome-svg-core/styles.css'
  ],
  runtimeConfig: {
    // The private keys which are only available server-side
    // Keys within public are also exposed client-side
    public: {
      // API
      API_BASE: process.env.API_BASE,
      // Firebase
      FIREBASE_API_KEY: process.env.FIREBASE_API_KEY,
      FIREBASE_AUTH_DOMAIN: process.env.FIREBASE_AUTH_DOMAIN,
      FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
      FIREBASE_STORAGE_BUCKET: process.env.FIREBASE_STORAGE_BUCKET,
      FIREBASE_MESSAGING_SENDER_ID: process.env.FIREBASE_MESSAGING_SENDER_ID,
      FIREBASE_APP_ID: process.env.FIREBASE_APP_ID,
      FIREBASE_MEASUREMENT_ID: process.env.FIREBASE_MEASUREMENT_ID,
    }
  },
  modules: [
    '@nuxtjs/color-mode',
    '@vueuse/nuxt',
    'nuxt-swiper',
    '@kevinmarrec/nuxt-pwa',
  ],
  vite: {
    css: {
      preprocessorOptions: {
        scss: {
          additionalData: `
            @use "@/assets/_variables.scss" as *;
          `
        }
      }
    }
  },
  pwa: {
    icon: false, // disables the icon module
    workbox: {
      enabled: true
    },
    meta: {
      name: 'Hoya Money',
    },
    manifest: {
      id: '/?standalone=true',
      name: 'Hoya Money',
      short_name: 'Hoya Money',
      description: 'Hoya Money',
      theme_color: '#2DA8CF',
      background_color: '#151B23',
      display: 'standalone',
      orientation: 'portrait-primary',
      icons: [
        {
          src: '/icons/icon-64.png',
          type: 'image/png',
          sizes: '64x64',
          purpose: 'any'
        },
        {
          src: '/icons/icon-120.png',
          type: 'image/png',
          sizes: '120x120',
          purpose: 'any'
        },
        {
          src: '/icons/icon-144.png',
          type: 'image/png',
          sizes: '144x144',
          purpose: 'any'
        },
        {
          src: '/icons/icon-152.png',
          type: 'image/png',
          sizes: '152x152',
          purpose: 'any'
        },
        {
          src: '/icons/icon-192.png',
          type: 'image/png',
          sizes: '192x192',
          purpose: 'any'
        },
        {
          src: '/icons/icon-384.png',
          type: 'image/png',
          sizes: '384x384',
          purpose: 'any'
        },
        {
          src: '/icons/icon-512.png',
          type: 'image/png',
          sizes: '512x512',
          purpose: 'any'
        },
      ],
    },
  }
})

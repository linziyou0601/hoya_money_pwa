// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  app: {
    head: {
      charset: 'utf-8',
      viewport: 'width=device-width, initial-scale=1',
      link: [
        { rel: 'stylesheet', href: 'https://cdn.jsdelivr.net/npm/bootstrap@5.2.3/dist/css/bootstrap.min.css' },
        { rel: 'script', href: 'https://cdn.jsdelivr.net/npm/bootstrap@5.2.3/dist/css/bootstrap.min.css', crossorigin: 'anonymous' }
      ],
    },
    pageTransition: { name: 'page', mode: 'out-in' }
  },
  css: [
    '@fortawesome/fontawesome-svg-core/styles.css'
  ],
  runtimeConfig: {
    // The private keys which are only available server-side
    // Keys within public are also exposed client-side
    public: {
      // API
      API_BASE: '/api',
      // Firebase
      FIREBASE_API_KEY: 'AIzaSyDhCmc54xwIaYCd4J2gPutqoxSXOe3jvA8',
      FIREBASE_AUTH_DOMAIN: 'hoya-money-app.firebaseapp.com',
      FIREBASE_PROJECT_ID: 'hoya-money-app',
      FIREBASE_STORAGE_BUCKET: 'hoya-money-app.appspot.com',
      FIREBASE_MESSAGING_SENDER_ID: '55412143228',
      FIREBASE_APP_ID: '1:55412143228:web:6c08473e1f404efe1bc5f9',
      FIREBASE_MEASUREMENT_ID: 'G-JB11T8GDCP',
    }
  },
  modules: [
    '@nuxtjs/color-mode',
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
  nitro: {
    preset: 'firebase'
  }
})

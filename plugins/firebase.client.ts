import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth } from "firebase/auth";

export default defineNuxtPlugin(nuxtApp => {
  const config = useRuntimeConfig()
  const { initUser } = useFirebaseAuth()

  const firebaseConfig = {
    apiKey: config.public.FIREBASE_API_KEY,
    authDomain: config.public.FIREBASE_AUTH_DOMAIN,
    projectId: config.public.FIREBASE_PROJECT_ID,
    storageBucket: config.public.FIREBASE_STORAGE_BUCKET,
    messagingSenderId: config.public.FIREBASE_MESSAGING_SENDER_ID,
    appId: config.public.FIREBASE_APP_ID,
    measurementId: config.public.FIREBASE_MEASUREMENT_ID
  };

  // 初始化 Firebase
  const app = initializeApp(firebaseConfig)

  // 初始化 Firebase Analytics, Authentication 並取得服務的參照
  const analytics = getAnalytics(app)
  const auth = getAuth(app)

  // 將 Firebase Analytics, Authentication 注入到 Vue App 中
  nuxtApp.vueApp.provide('analytics', analytics)
  nuxtApp.provide('analytics', analytics)
  nuxtApp.vueApp.provide('auth', auth)
  nuxtApp.provide('auth', auth)

  // 初始化 Firebase Authentication的 onAuthStateChanged
  initUser()
})

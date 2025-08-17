import { initializeApp, getApp, getApps } from 'firebase/app'
import type { FirebaseApp } from 'firebase/app'

/**
 * 取得或初始化 Firebase App（單例）
 */
export function ensureFirebaseApp(): FirebaseApp {
  if (getApps().length > 0) return getApp()
  const config = useRuntimeConfig()
  const firebaseConfig = {
    apiKey: config.public.FIREBASE_API_KEY,
    authDomain: config.public.FIREBASE_AUTH_DOMAIN,
    projectId: config.public.FIREBASE_PROJECT_ID,
    storageBucket: config.public.FIREBASE_STORAGE_BUCKET,
    messagingSenderId: config.public.FIREBASE_MESSAGING_SENDER_ID,
    appId: config.public.FIREBASE_APP_ID,
    measurementId: config.public.FIREBASE_MEASUREMENT_ID,
  }
  return initializeApp(firebaseConfig)
}



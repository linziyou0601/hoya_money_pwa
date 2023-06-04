export default defineNuxtRouteMiddleware((to, from) => {
  const { useFirebaseUser } = useStates();
  const firebaseUser = useFirebaseUser();

  if (!firebaseUser.value?.uid) {
    console.log(`access page ${to.fullPath} without login, redirecting...`)
    return navigateTo('/login')
  }
})

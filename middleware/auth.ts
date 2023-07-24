export default defineNuxtRouteMiddleware((to, from) => {
  const { useFirebaseUser } = useStates();
  const firebaseUser = useFirebaseUser();

  if (!firebaseUser.value?.uid) {
    return navigateTo('/')
  }
})

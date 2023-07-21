export default defineNuxtRouteMiddleware((to, from) => {
  const { useFirebaseUser, usePathTo } = useStates();
  const firebaseUser = useFirebaseUser();
  const pathTo = usePathTo();

  if (!firebaseUser.value?.uid) {
    pathTo.value = to.fullPath;
    return navigateTo('/')
  }
})

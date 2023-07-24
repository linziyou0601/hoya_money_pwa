export default defineNuxtRouteMiddleware((to, from) => {
  const { usePathTo } = useStates();
  const pathTo = usePathTo();

  if (!pathTo.value) {
    pathTo.value = to.fullPath;
  }
})

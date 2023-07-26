export default defineNuxtRouteMiddleware((to, from) => {
  const { usePathTo } = useStates();
  const pathTo = usePathTo();

  pathTo.value = to.fullPath;
})

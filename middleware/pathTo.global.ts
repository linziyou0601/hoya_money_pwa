export default defineNuxtRouteMiddleware((to, from) => {
  const { usePathTo } = useStates();
  const pathTo = usePathTo();
  pathTo.value = to.fullPath;
  console.log('pathTo: ', pathTo.value)
})

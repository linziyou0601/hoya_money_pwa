export default defineEventHandler(event => {
  const now: Date = new Date()
  const timeStr: string = now.toISOString()
  console.log(`${timeStr} [request] [${event.node.req.method}] ${event.node.req.url}`)
})
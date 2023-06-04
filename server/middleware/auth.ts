export default defineEventHandler(async event => {
  if (event.node.req.method === 'POST' && event.path.startsWith('/api')) {
    const body = await readBody(event)
    if (!body.user_id) {
      throw createError({
        statusCode: 401,
        name: 'UserNotAuthorizedError',
        message: 'unauthorized, user_id not found',
        statusMessage: "Unauthorized",
      })
    }
  }
})

export default defineEventHandler(event => {
  throw createError({
    statusCode: 404,
    name: 'NotFoundError',
    message: 'page not found',
    statusMessage: "Not Found",
  })
})
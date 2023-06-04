export default defineEventHandler(async event => {
  const body = await readBody(event)
  return {
    statusCode: 200,
    message: '',
    data: {
      user_id: body.user_id,
      accounts: []
    }
  }
})
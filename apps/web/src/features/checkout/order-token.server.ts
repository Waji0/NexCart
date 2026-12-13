import crypto from 'node:crypto'

function getOrderTokenSecret(): string {
  const secret = process.env.AUTH_SECRET ?? process.env.DATABASE_URL
  if (!secret) {
    throw new Error(
      'AUTH_SECRET or DATABASE_URL must be configured to sign order access tokens.',
    )
  }
  return secret
}

export function createOrderAccessToken(
  orderNumber: string,
  orderId: string,
): string {
  return crypto
    .createHmac('sha256', getOrderTokenSecret())
    .update(`order:${orderNumber}:${orderId}`)
    .digest('base64url')
}

export function verifyOrderAccessToken(
  orderNumber: string,
  orderId: string,
  token: string,
): boolean {
  if (!token) return false
  const expected = createOrderAccessToken(orderNumber, orderId)
  const expectedBuf = Buffer.from(expected)
  const providedBuf = Buffer.from(token)
  if (expectedBuf.length !== providedBuf.length) {
    return false
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf)
}

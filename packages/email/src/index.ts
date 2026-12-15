export {
  renderOrderConfirmationHtml,
  sendOrderConfirmationEmail,
  type OrderConfirmationEmailInput,
} from './order-confirmation'

export {
  renderAbandonedCartHtml,
  sendAbandonedCartEmail,
  type AbandonedCartEmailInput,
} from './abandoned-cart'

export const EMAIL_TEMPLATES = [
  'order-confirmation',
  'abandoned-cart',
  'shipping-update',
  'back-in-stock',
] as const

export type EmailTemplateName = (typeof EMAIL_TEMPLATES)[number]

export {
  renderOrderConfirmationHtml,
  sendOrderConfirmationEmail,
  type OrderConfirmationEmailInput,
} from './order-confirmation'

export const EMAIL_TEMPLATES = [
  'order-confirmation',
  'shipping-update',
  'back-in-stock',
] as const

export type EmailTemplateName = (typeof EMAIL_TEMPLATES)[number]

// Phase 3: Resend + React Email transactional templates
export const EMAIL_TEMPLATES = [
  'order-confirmation',
  'shipping-update',
  'back-in-stock',
] as const

export type EmailTemplateName = (typeof EMAIL_TEMPLATES)[number]

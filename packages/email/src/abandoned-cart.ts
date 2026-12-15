import { Resend } from 'resend'

export interface AbandonedCartEmailInput {
  to: string
  customerName: string
  checkoutUrl: string
  currency: string
  subtotalCents: number
  couponCode?: string | null
  items: Array<{
    productTitle: string
    quantity: number
    unitPriceCents: number
  }>
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(cents / 100)
}

export function renderAbandonedCartHtml(
  input: AbandonedCartEmailInput,
): string {
  const safeName = escapeHtml(input.customerName)
  const safeUrl = escapeHtml(input.checkoutUrl)
  const safeCoupon = input.couponCode ? escapeHtml(input.couponCode) : null

  const rows = input.items
    .map(
      (item) => `
      <tr>
        <td style="padding:8px 0;border-bottom:1px solid #e4e4e7;">${escapeHtml(item.productTitle)}</td>
        <td style="padding:8px 0;border-bottom:1px solid #e4e4e7;text-align:center;">${item.quantity}</td>
        <td style="padding:8px 0;border-bottom:1px solid #e4e4e7;text-align:right;">${formatMoney(item.unitPriceCents * item.quantity, input.currency)}</td>
      </tr>`,
    )
    .join('')

  return `
  <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#18181b;">
    <h1 style="font-size:22px;margin:0 0 8px;">Still thinking it over, ${safeName}?</h1>
    <p style="color:#52525b;margin:0 0 20px;">We saved the items in your NexCart bag so you can pick up right where you left off.</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px;">
      <tbody>${rows}</tbody>
    </table>
    <div style="margin-top:16px;font-size:15px;font-weight:600;text-align:right;">
      Cart Subtotal: ${formatMoney(input.subtotalCents, input.currency)}
    </div>
    ${
      safeCoupon
        ? `<div style="margin-top:16px;padding:12px 16px;border-radius:10px;background:#ecfdf5;color:#065f46;font-size:14px;">Use code <strong>${safeCoupon}</strong> at checkout for an exclusive savings offer.</div>`
        : ''
    }
    <div style="margin-top:24px;">
      <a href="${safeUrl}" style="display:inline-block;background:#18181b;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-size:14px;font-weight:600;">Complete Your Order</a>
    </div>
    <p style="margin-top:28px;font-size:12px;color:#71717a;">NexCart — Next-Generation E-Commerce</p>
  </div>`
}

export async function sendAbandonedCartEmail(
  input: AbandonedCartEmailInput,
): Promise<{ sent: boolean; mode: 'resend' | 'console' }> {
  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.EMAIL_FROM ?? 'NexCart <noreply@nexcart.local>'

  if (!apiKey) {
    console.info(
      `[email:dev] Abandoned cart recovery -> ${input.to} (Subtotal: ${formatMoney(input.subtotalCents, input.currency)}${input.couponCode ? `, Coupon: ${input.couponCode}` : ''})`,
    )
    return { sent: true, mode: 'console' }
  }

  const resend = new Resend(apiKey)
  await resend.emails.send({
    from,
    to: input.to,
    subject: 'You left something in your NexCart bag',
    html: renderAbandonedCartHtml(input),
  })

  return { sent: true, mode: 'resend' }
}

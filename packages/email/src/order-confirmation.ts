import { Resend } from 'resend'

export interface OrderConfirmationEmailInput {
  to: string
  customerName: string
  orderNumber: string
  currency: string
  subtotalCents: number
  discountCents: number
  shippingCents: number
  taxCents: number
  totalCents: number
  items: Array<{
    productTitle: string
    variantTitle: string | null
    quantity: number
    totalPriceCents: number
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

export function renderOrderConfirmationHtml(
  input: OrderConfirmationEmailInput,
): string {
  const rows = input.items
    .map(
      (item) => `
      <tr>
        <td style="padding:8px 0;border-bottom:1px solid #e4e4e7;">
          <strong>${escapeHtml(item.productTitle)}</strong>${item.variantTitle ? `<br/><span style="color:#71717a;font-size:12px;">${escapeHtml(item.variantTitle)}</span>` : ''}
        </td>
        <td style="padding:8px 0;border-bottom:1px solid #e4e4e7;text-align:center;">${item.quantity}</td>
        <td style="padding:8px 0;border-bottom:1px solid #e4e4e7;text-align:right;">${formatMoney(item.totalPriceCents, input.currency)}</td>
      </tr>`,
    )
    .join('')

  const safeName = escapeHtml(input.customerName)
  const safeOrderNumber = escapeHtml(input.orderNumber)

  return `
  <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#18181b;">
    <h1 style="font-size:22px;margin:0 0 8px;">Thanks for your order, ${safeName}!</h1>
    <p style="color:#52525b;margin:0 0 20px;">Order <strong>${safeOrderNumber}</strong> has been confirmed.</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px;">
      <thead>
        <tr>
          <th style="text-align:left;padding-bottom:8px;border-bottom:2px solid #18181b;">Item</th>
          <th style="text-align:center;padding-bottom:8px;border-bottom:2px solid #18181b;">Qty</th>
          <th style="text-align:right;padding-bottom:8px;border-bottom:2px solid #18181b;">Total</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <div style="margin-top:16px;font-size:14px;text-align:right;line-height:1.8;">
      <div>Subtotal: ${formatMoney(input.subtotalCents, input.currency)}</div>
      ${input.discountCents > 0 ? `<div style="color:#059669;">Discount: -${formatMoney(input.discountCents, input.currency)}</div>` : ''}
      <div>Shipping: ${input.shippingCents === 0 ? 'Free' : formatMoney(input.shippingCents, input.currency)}</div>
      <div>Tax: ${formatMoney(input.taxCents, input.currency)}</div>
      <div style="font-size:16px;font-weight:700;margin-top:6px;">Total Paid: ${formatMoney(input.totalCents, input.currency)}</div>
    </div>
    <p style="margin-top:28px;font-size:12px;color:#71717a;">NexCart — Next-Generation E-Commerce</p>
  </div>`
}

export async function sendOrderConfirmationEmail(
  input: OrderConfirmationEmailInput,
): Promise<{ sent: boolean; mode: 'resend' | 'console' }> {
  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.EMAIL_FROM ?? 'NexCart <noreply@nexcart.local>'

  if (!apiKey) {
    console.info(
      `[email:dev] Order confirmation for ${input.orderNumber} -> ${input.to} (Total: ${formatMoney(input.totalCents, input.currency)})`,
    )
    return { sent: true, mode: 'console' }
  }

  const resend = new Resend(apiKey)
  await resend.emails.send({
    from,
    to: input.to,
    subject: `Order Confirmed: ${input.orderNumber} — NexCart`,
    html: renderOrderConfirmationHtml(input),
  })

  return { sent: true, mode: 'resend' }
}

import { describe, expect, it } from 'vitest'
import { renderOrderConfirmationHtml } from './order-confirmation'

describe('@nexcart/email order confirmation', () => {
  it('escapes HTML injection payloads in customer and product fields', () => {
    const html = renderOrderConfirmationHtml({
      to: 'buyer@example.com',
      customerName: '<script>alert("xss")</script>Alice',
      orderNumber: 'NXC-261213-ABC123',
      currency: 'USD',
      subtotalCents: 5000,
      discountCents: 500,
      shippingCents: 0,
      taxCents: 360,
      totalCents: 4860,
      items: [
        {
          productTitle: '<img src=x onerror=alert(1)>Headphones',
          variantTitle: 'Midnight & "Gold"',
          quantity: 1,
          totalPriceCents: 5000,
        },
      ],
    })

    expect(html).not.toContain('<script>')
    expect(html).not.toContain('<img src=x')
    expect(html).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;Alice')
    expect(html).toContain('Midnight &amp; &quot;Gold&quot;')
    expect(html).toContain('$48.60')
    expect(html).toContain('Free')
  })
})

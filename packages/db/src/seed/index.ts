import { createDb } from '../client'
import {
  categories,
  inventoryRecords,
  products,
  productVariants,
  roles,
  shippingMethods,
} from '../schema'

async function seed() {
  const databaseUrl =
    process.env.DATABASE_URL ??
    'postgresql://nexcart:nexcart_dev_password@localhost:5432/nexcart'

  const db = createDb(databaseUrl)

  console.log('Seeding NexCart database...')

  await db
    .insert(roles)
    .values([
      { name: 'customer', description: 'Standard storefront customer' },
      { name: 'admin', description: 'Full platform administrator' },
      { name: 'support', description: 'Customer support specialist' },
    ])
    .onConflictDoNothing()

  await db
    .insert(shippingMethods)
    .values([
      {
        name: 'Standard Shipping',
        code: 'standard',
        description: 'Delivered in 4-6 business days',
        priceCents: 699,
        freeThresholdCents: 7500,
        estimatedDaysMin: 4,
        estimatedDaysMax: 6,
      },
      {
        name: 'Express Shipping',
        code: 'express',
        description: 'Delivered in 1-2 business days',
        priceCents: 1899,
        estimatedDaysMin: 1,
        estimatedDaysMax: 2,
      },
    ])
    .onConflictDoNothing()

  const insertedCategories = await db
    .insert(categories)
    .values([
      {
        name: 'Audio',
        slug: 'audio',
        description: 'Headphones, earbuds, and portable speakers',
        sortOrder: 1,
      },
      {
        name: 'Wearables',
        slug: 'wearables',
        description: 'Smartwatches and fitness trackers',
        sortOrder: 2,
      },
      {
        name: 'Accessories',
        slug: 'accessories',
        description: 'Chargers, cases, and everyday tech essentials',
        sortOrder: 3,
      },
    ])
    .onConflictDoNothing()
    .returning()

  const audioCategory = insertedCategories.find((c) => c.slug === 'audio')

  if (audioCategory) {
    const [sampleProduct] = await db
      .insert(products)
      .values({
        title: 'NexSound Pro ANC Headphones',
        slug: 'nexsound-pro-anc-headphones',
        shortDescription:
          'Wireless active noise-cancelling headphones with 40-hour battery life.',
        descriptionMarkdown:
          '## Studio-grade sound anywhere\n\n- Adaptive Active Noise Cancellation\n- 40-hour battery life with USB-C fast charging\n- Ultra-soft memory foam ear cushions',
        categoryId: audioCategory.id,
        brand: 'NexSound',
        status: 'active',
        badge: 'featured',
        basePriceCents: 19900,
        compareAtPriceCents: 24900,
        tags: ['wireless', 'anc', 'headphones', 'audio'],
        isFeatured: true,
      })
      .onConflictDoNothing()
      .returning()

    if (sampleProduct) {
      const [variant] = await db
        .insert(productVariants)
        .values({
          productId: sampleProduct.id,
          sku: 'NXS-PRO-BLK',
          title: 'Matte Black',
          priceCents: 19900,
          compareAtPriceCents: 24900,
          options: { color: 'Matte Black' },
          isDefault: true,
        })
        .onConflictDoNothing()
        .returning()

      if (variant) {
        await db
          .insert(inventoryRecords)
          .values({
            variantId: variant.id,
            quantityAvailable: 42,
            lowStockThreshold: 5,
          })
          .onConflictDoNothing()
      }
    }
  }

  console.log('Seed completed successfully.')
  process.exit(0)
}

seed().catch((error) => {
  console.error('Seed failed:', error)
  process.exit(1)
})

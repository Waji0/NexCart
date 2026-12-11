import { eq } from 'drizzle-orm'
import { createDb } from '../client'
import {
  categories,
  collectionProducts,
  collections,
  coupons,
  inventoryRecords,
  productImages,
  products,
  productVariants,
  roles,
  shippingMethods,
} from '../schema'

interface SeedProduct {
  title: string
  slug: string
  categorySlug: string
  brand: string
  badge:
    | 'new'
    | 'sale'
    | 'featured'
    | 'limited_stock'
    | 'backorder'
    | 'preorder'
    | null
  basePriceCents: number
  compareAtPriceCents: number | null
  shortDescription: string
  descriptionMarkdown: string
  tags: string[]
  attributes: Record<string, string>
  seoTitle: string
  seoDescription: string
  isFeatured: boolean
  images: Array<{ url: string; altText: string }>
  variants: Array<{
    sku: string
    title: string
    priceCents: number
    compareAtPriceCents?: number | null
    options: Record<string, string>
    quantityAvailable: number
    lowStockThreshold?: number
    allowBackorder?: boolean
  }>
}

const SEED_CATEGORIES = [
  {
    name: 'Audio',
    slug: 'audio',
    description: 'Studio headphones, wireless earbuds, and portable speakers.',
    imageUrl:
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80',
    sortOrder: 1,
  },
  {
    name: 'Wearables',
    slug: 'wearables',
    description: 'Smartwatches, fitness trackers, and everyday health tech.',
    imageUrl:
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80',
    sortOrder: 2,
  },
  {
    name: 'Accessories',
    slug: 'accessories',
    description: 'GaN chargers, mechanical keyboards, and desk essentials.',
    imageUrl:
      'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=80',
    sortOrder: 3,
  },
  {
    name: 'Smart Home',
    slug: 'smart-home',
    description: 'Ambient lighting, smart hubs, and connected workspace gear.',
    imageUrl:
      'https://images.unsplash.com/photo-1558089687-f282ffcbc126?auto=format&fit=crop&w=900&q=80',
    sortOrder: 4,
  },
] as const

const SEED_PRODUCTS: SeedProduct[] = [
  {
    title: 'NexSound Pro ANC Headphones',
    slug: 'nexsound-pro-anc-headphones',
    categorySlug: 'audio',
    brand: 'NexSound',
    badge: 'featured',
    basePriceCents: 19900,
    compareAtPriceCents: 24900,
    shortDescription:
      'Wireless active noise-cancelling headphones with 40-hour battery life and spatial audio.',
    descriptionMarkdown: `## Studio-grade sound anywhere

Engineered with custom 40mm beryllium-coated drivers and hybrid adaptive ANC that blocks up to 42dB of ambient noise.

### Key Highlights
- **40-hour battery life** with USB-C fast charging (10 min = 5 hours playback)
- **Multipoint Bluetooth 5.4** for seamless switching between laptop and phone
- **Plush memory foam** ear cushions built for all-day comfort`,
    tags: ['wireless', 'anc', 'headphones', 'audio', 'bluetooth'],
    attributes: {
      Connectivity: 'Bluetooth 5.4 + 3.5mm Aux',
      'Battery Life': '40 hours (ANC On)',
      Weight: '254g',
      Warranty: '2 Years',
    },
    seoTitle: 'NexSound Pro ANC Headphones | NexCart',
    seoDescription:
      'Experience 40-hour battery life and adaptive noise cancellation with NexSound Pro ANC Headphones.',
    isFeatured: true,
    images: [
      {
        url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1000&q=80',
        altText: 'NexSound Pro ANC Headphones front view',
      },
      {
        url: 'https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=1000&q=80',
        altText: 'NexSound Pro ANC Headphones side detail',
      },
    ],
    variants: [
      {
        sku: 'NXS-PRO-BLK',
        title: 'Matte Black',
        priceCents: 19900,
        compareAtPriceCents: 24900,
        options: { Color: 'Matte Black' },
        quantityAvailable: 42,
      },
      {
        sku: 'NXS-PRO-SLV',
        title: 'Titanium Silver',
        priceCents: 20900,
        compareAtPriceCents: 24900,
        options: { Color: 'Titanium Silver' },
        quantityAvailable: 4,
        lowStockThreshold: 5,
      },
    ],
  },
  {
    title: 'AeroPods Studio Wireless Earbuds',
    slug: 'aeropods-studio-wireless-earbuds',
    categorySlug: 'audio',
    brand: 'NexSound',
    badge: 'new',
    basePriceCents: 12900,
    compareAtPriceCents: null,
    shortDescription:
      'Featherweight ANC earbuds with IPX5 sweat resistance and wireless charging case.',
    descriptionMarkdown: `## Pocket-sized precision audio

Dual-driver acoustics deliver crisp highs and deep bass in an ergonomic 4.6g shell.

### What's in the Box
- AeroPods Studio Earbuds & Qi2 Wireless Case
- 4 pairs of silicone ear tips (XS, S, M, L)
- Braided USB-C charging cable`,
    tags: ['earbuds', 'wireless', 'anc', 'fitness', 'audio'],
    attributes: {
      'Water Resistance': 'IPX5',
      'Battery Life': '8h earbuds / 32h total with case',
      Charging: 'USB-C & Qi2 Wireless',
    },
    seoTitle: 'AeroPods Studio Wireless Earbuds | NexCart',
    seoDescription:
      'Compact wireless ANC earbuds with 32-hour total battery life and IPX5 water resistance.',
    isFeatured: true,
    images: [
      {
        url: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=1000&q=80',
        altText: 'AeroPods Studio Wireless Earbuds',
      },
    ],
    variants: [
      {
        sku: 'ARP-STU-WHT',
        title: 'Pearl White',
        priceCents: 12900,
        options: { Color: 'Pearl White' },
        quantityAvailable: 28,
      },
      {
        sku: 'ARP-STU-OBS',
        title: 'Obsidian',
        priceCents: 12900,
        options: { Color: 'Obsidian' },
        quantityAvailable: 19,
      },
    ],
  },
  {
    title: 'PulseWatch Ultra Titanium',
    slug: 'pulsewatch-ultra-titanium',
    categorySlug: 'wearables',
    brand: 'PulseFit',
    badge: 'featured',
    basePriceCents: 34900,
    compareAtPriceCents: 39900,
    shortDescription:
      'Grade-5 titanium GPS smartwatch with dual-frequency tracking and 10-day battery.',
    descriptionMarkdown: `## Built for endurance and everyday clarity

A 2000-nit sapphire AMOLED display paired with clinical-grade heart rate, SpO2, and sleep recovery metrics.

### Features
- **Dual-band L1+L5 GPS** for pinpoint trail and city accuracy
- **100m water resistance** suitable for open-water swimming
- **10-day typical battery** on a single magnetic charge`,
    tags: ['smartwatch', 'gps', 'titanium', 'fitness', 'wearables'],
    attributes: {
      Case: 'Grade-5 Titanium (45mm)',
      Display: '1.43" Sapphire AMOLED',
      'Water Rating': '10 ATM (100m)',
    },
    seoTitle: 'PulseWatch Ultra Titanium Smartwatch | NexCart',
    seoDescription:
      'Durable titanium GPS smartwatch with sapphire AMOLED display and 10-day battery life.',
    isFeatured: true,
    images: [
      {
        url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1000&q=80',
        altText: 'PulseWatch Ultra Titanium Smartwatch',
      },
      {
        url: 'https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=1000&q=80',
        altText: 'PulseWatch Ultra on wrist',
      },
    ],
    variants: [
      {
        sku: 'PLW-ULT-45-BLK',
        title: '45mm / Alpine Black Band',
        priceCents: 34900,
        compareAtPriceCents: 39900,
        options: { Size: '45mm', Band: 'Alpine Black' },
        quantityAvailable: 14,
      },
      {
        sku: 'PLW-ULT-45-ORG',
        title: '45mm / Trail Orange Band',
        priceCents: 34900,
        compareAtPriceCents: 39900,
        options: { Size: '45mm', Band: 'Trail Orange' },
        quantityAvailable: 3,
        lowStockThreshold: 5,
      },
    ],
  },
  {
    title: 'KeyCraft 75% Aluminum Mechanical Keyboard',
    slug: 'keycraft-75-aluminum-mechanical-keyboard',
    categorySlug: 'accessories',
    brand: 'KeyCraft',
    badge: 'limited_stock',
    basePriceCents: 16900,
    compareAtPriceCents: null,
    shortDescription:
      'CNC-machined aluminum gasket-mount keyboard with hot-swappable tactile switches.',
    descriptionMarkdown: `## Tactile precision for developers & creators

CNC-milled from a solid block of 6063 aluminum with triple-layer Poron acoustic foam and QMK/VIA programmability.

### Specifications
- **Hot-swappable PCB** compatible with 3-pin & 5-pin switches
- **Tri-mode connectivity**: 2.4GHz wireless, Bluetooth 5.3, and USB-C
- **PBT double-shot keycaps** resistant to shine`,
    tags: ['keyboard', 'mechanical', 'desk', 'workspace', 'accessories'],
    attributes: {
      Layout: '75% (82 Keys + Rotary Knob)',
      Chassis: 'CNC 6063 Aluminum',
      Firmware: 'QMK / VIA',
    },
    seoTitle: 'KeyCraft 75% Aluminum Mechanical Keyboard | NexCart',
    seoDescription:
      'CNC aluminum gasket-mount 75% mechanical keyboard with hot-swappable switches and QMK/VIA support.',
    isFeatured: true,
    images: [
      {
        url: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=1000&q=80',
        altText: 'KeyCraft 75% Mechanical Keyboard',
      },
    ],
    variants: [
      {
        sku: 'KCF-75-TAC-GRY',
        title: 'Space Gray / Tactile Brown',
        priceCents: 16900,
        options: { Color: 'Space Gray', Switch: 'Tactile Brown' },
        quantityAvailable: 3,
        lowStockThreshold: 5,
      },
      {
        sku: 'KCF-75-LIN-BLK',
        title: 'Anodized Black / Linear Red',
        priceCents: 16900,
        options: { Color: 'Anodized Black', Switch: 'Linear Red' },
        quantityAvailable: 0,
        allowBackorder: false,
      },
    ],
  },
  {
    title: 'VoltCore 140W GaN 4-Port Charger',
    slug: 'voltcore-140w-gan-4-port-charger',
    categorySlug: 'accessories',
    brand: 'VoltCore',
    badge: 'sale',
    basePriceCents: 6900,
    compareAtPriceCents: 8900,
    shortDescription:
      'Ultra-compact PD 3.1 GaN power adapter that charges two laptops and two phones simultaneously.',
    descriptionMarkdown: `## One charger for your entire backpack

Powered by GaN III architecture for cooler, higher-efficiency power delivery up to 140W on a single USB-C port.

### Port Allocation
- **USB-C1**: Up to 140W PD 3.1
- **USB-C2**: Up to 100W PD 3.0
- **USB-C3**: Up to 30W
- **USB-A**: Up to 18W QC 3.0`,
    tags: ['charger', 'gan', 'usb-c', 'travel', 'accessories'],
    attributes: {
      'Max Output': '140W (PD 3.1)',
      Ports: '3× USB-C, 1× USB-A',
      Plug: 'Foldable US + EU/UK adapters',
    },
    seoTitle: 'VoltCore 140W GaN 4-Port Charger | NexCart',
    seoDescription:
      'Charge laptops and mobile devices at full speed with the compact VoltCore 140W GaN 4-Port Charger.',
    isFeatured: false,
    images: [
      {
        url: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=1000&q=80',
        altText: 'VoltCore 140W GaN Charger',
      },
    ],
    variants: [
      {
        sku: 'VLT-140-BLK',
        title: 'Graphite Black',
        priceCents: 6900,
        compareAtPriceCents: 8900,
        options: { Color: 'Graphite Black' },
        quantityAvailable: 65,
      },
    ],
  },
  {
    title: 'Lumina Halo Smart Desk Lamp',
    slug: 'lumina-halo-smart-desk-lamp',
    categorySlug: 'smart-home',
    brand: 'Lumina',
    badge: 'new',
    basePriceCents: 11900,
    compareAtPriceCents: null,
    shortDescription:
      'CRI 97+ asymmetric desk lamp with Matter support, circadian dimming, and wireless dial.',
    descriptionMarkdown: `## Glare-free illumination tuned to your day

Optical asymmetric lens eliminates screen glare while delivering museum-grade CRI 97+ color accuracy.

### Smart Integrations
- Native **Matter over Thread** support
- Works with Apple Home, Google Home, and Home Assistant
- Includes magnetic wireless rotary dimmer puck`,
    tags: ['lamp', 'smart-home', 'matter', 'lighting', 'desk'],
    attributes: {
      'Color Rendering': 'CRI 97+',
      'Color Temp': '2700K – 6500K',
      Protocol: 'Matter / Wi-Fi / BLE',
    },
    seoTitle: 'Lumina Halo Smart Desk Lamp | NexCart',
    seoDescription:
      'Glare-free CRI 97+ smart desk lamp with Matter support and wireless rotary dimmer.',
    isFeatured: false,
    images: [
      {
        url: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=1000&q=80',
        altText: 'Lumina Halo Smart Desk Lamp',
      },
    ],
    variants: [
      {
        sku: 'LUM-HALO-BLK',
        title: 'Matte Black',
        priceCents: 11900,
        options: { Finish: 'Matte Black' },
        quantityAvailable: 22,
      },
      {
        sku: 'LUM-HALO-SLV',
        title: 'Brushed Silver',
        priceCents: 12900,
        options: { Finish: 'Brushed Silver' },
        quantityAvailable: 11,
      },
    ],
  },
  {
    title: 'EchoSphere Portable Hi-Fi Speaker',
    slug: 'echosphere-portable-hifi-speaker',
    categorySlug: 'audio',
    brand: 'NexSound',
    badge: 'sale',
    basePriceCents: 14900,
    compareAtPriceCents: 17900,
    shortDescription:
      '360-degree omnidirectional Wi-Fi & Bluetooth speaker with IP67 dust and water resistance.',
    descriptionMarkdown: `## Room-filling 360° acoustics indoors or outdoors

Dual passive radiators and a dedicated woofer produce warm, distortion-free bass even at high volume.

### Highlights
- **IP67 waterproof & dustproof** woven acoustic shell
- **AirPlay 2 & Bluetooth 5.3** dual streaming
- **24-hour battery** with USB-C power bank out`,
    tags: ['speaker', 'portable', 'waterproof', 'audio'],
    attributes: {
      'Water Rating': 'IP67',
      'Battery Life': '24 hours',
      Connectivity: 'Wi-Fi (AirPlay 2) + Bluetooth 5.3',
    },
    seoTitle: 'EchoSphere Portable Hi-Fi Speaker | NexCart',
    seoDescription:
      'Waterproof 360-degree portable Hi-Fi speaker with AirPlay 2 and 24-hour battery life.',
    isFeatured: false,
    images: [
      {
        url: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=1000&q=80',
        altText: 'EchoSphere Portable Hi-Fi Speaker',
      },
    ],
    variants: [
      {
        sku: 'ECH-SPH-SAG',
        title: 'Sage Green',
        priceCents: 14900,
        compareAtPriceCents: 17900,
        options: { Color: 'Sage Green' },
        quantityAvailable: 16,
      },
      {
        sku: 'ECH-SPH-CHR',
        title: 'Charcoal',
        priceCents: 14900,
        compareAtPriceCents: 17900,
        options: { Color: 'Charcoal' },
        quantityAvailable: 9,
      },
    ],
  },
  {
    title: 'AuraRing Gen 2 Smart Health Ring',
    slug: 'auraring-gen-2-smart-health-ring',
    categorySlug: 'wearables',
    brand: 'PulseFit',
    badge: 'preorder',
    basePriceCents: 29900,
    compareAtPriceCents: null,
    shortDescription:
      'Screen-free titanium smart ring tracking sleep stages, HRV, temperature trends, and readiness.',
    descriptionMarkdown: `## Invisible health intelligence on your finger

Weighing just 3 grams in brushed PVD titanium, AuraRing Gen 2 delivers continuous biometric insights without a single notification buzz.

### Tracking Capabilities
- Sleep staging (REM, Deep, Light) & nocturnal HRV
- Skin temperature deviation & recovery readiness score
- **7-day battery life** with pocket charging dock`,
    tags: ['smart-ring', 'sleep', 'health', 'titanium', 'wearables'],
    attributes: {
      Material: 'PVD Titanium',
      Weight: '3g',
      'Battery Life': 'Up to 7 days',
    },
    seoTitle: 'AuraRing Gen 2 Smart Health Ring | NexCart',
    seoDescription:
      'Screen-free titanium smart ring for sleep, HRV, and daily readiness tracking.',
    isFeatured: false,
    images: [
      {
        url: 'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=1000&q=80',
        altText: 'AuraRing Gen 2 Smart Health Ring',
      },
    ],
    variants: [
      {
        sku: 'AUR-G2-STL-9',
        title: 'Stealth Black / Size 9',
        priceCents: 29900,
        options: { Finish: 'Stealth Black', Size: '9' },
        quantityAvailable: 0,
        allowBackorder: true,
      },
      {
        sku: 'AUR-G2-GLD-8',
        title: 'Brushed Gold / Size 8',
        priceCents: 32900,
        options: { Finish: 'Brushed Gold', Size: '8' },
        quantityAvailable: 0,
        allowBackorder: true,
      },
    ],
  },
]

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

  await db
    .insert(coupons)
    .values([
      {
        code: 'WELCOME10',
        type: 'percentage',
        value: 10,
        minOrderCents: 2500,
        isActive: true,
      },
      {
        code: 'SAVE20',
        type: 'fixed_amount',
        value: 2000,
        minOrderCents: 10000,
        isActive: true,
      },
      {
        code: 'FREESHIP',
        type: 'free_shipping',
        value: 0,
        isActive: true,
      },
    ])
    .onConflictDoNothing()

  for (const cat of SEED_CATEGORIES) {
    await db.insert(categories).values(cat).onConflictDoNothing()
  }

  const allCategories = await db.select().from(categories)
  const categoryBySlug = new Map(allCategories.map((c) => [c.slug, c.id]))

  await db
    .insert(collections)
    .values([
      {
        title: 'Featured Picks',
        slug: 'featured-picks',
        description: 'Handpicked flagship products across NexCart.',
      },
      {
        title: 'Best Sellers',
        slug: 'best-sellers',
        description: 'Most-loved gear by the NexCart community.',
      },
    ])
    .onConflictDoNothing()

  const [featuredCollection] = await db
    .select()
    .from(collections)
    .where(eq(collections.slug, 'featured-picks'))
    .limit(1)

  for (const item of SEED_PRODUCTS) {
    const categoryId = categoryBySlug.get(item.categorySlug) ?? null

    await db
      .insert(products)
      .values({
        title: item.title,
        slug: item.slug,
        shortDescription: item.shortDescription,
        descriptionMarkdown: item.descriptionMarkdown,
        categoryId,
        brand: item.brand,
        status: 'active',
        badge: item.badge,
        basePriceCents: item.basePriceCents,
        compareAtPriceCents: item.compareAtPriceCents,
        tags: item.tags,
        attributes: item.attributes,
        seoTitle: item.seoTitle,
        seoDescription: item.seoDescription,
        isFeatured: item.isFeatured,
      })
      .onConflictDoNothing()

    const [product] = await db
      .select()
      .from(products)
      .where(eq(products.slug, item.slug))
      .limit(1)

    if (!product) continue

    const existingImages = await db
      .select()
      .from(productImages)
      .where(eq(productImages.productId, product.id))

    if (existingImages.length === 0) {
      await db.insert(productImages).values(
        item.images.map((img, index) => ({
          productId: product.id,
          url: img.url,
          altText: img.altText,
          sortOrder: index,
          isPrimary: index === 0,
        })),
      )
    }

    for (let i = 0; i < item.variants.length; i++) {
      const v = item.variants[i]
      if (!v) continue

      await db
        .insert(productVariants)
        .values({
          productId: product.id,
          sku: v.sku,
          title: v.title,
          priceCents: v.priceCents,
          compareAtPriceCents: v.compareAtPriceCents ?? null,
          options: v.options,
          isDefault: i === 0,
        })
        .onConflictDoNothing()

      const [variant] = await db
        .select()
        .from(productVariants)
        .where(eq(productVariants.sku, v.sku))
        .limit(1)

      if (variant) {
        await db
          .insert(inventoryRecords)
          .values({
            variantId: variant.id,
            quantityAvailable: v.quantityAvailable,
            lowStockThreshold: v.lowStockThreshold ?? 5,
            allowBackorder: v.allowBackorder ?? false,
          })
          .onConflictDoNothing()
      }
    }

    if (item.isFeatured && featuredCollection) {
      await db
        .insert(collectionProducts)
        .values({
          collectionId: featuredCollection.id,
          productId: product.id,
        })
        .onConflictDoNothing()
    }
  }

  console.log(
    `Seed completed: ${SEED_CATEGORIES.length} categories, ${SEED_PRODUCTS.length} products.`,
  )
  process.exit(0)
}

seed().catch((error) => {
  console.error('Seed failed:', error)
  process.exit(1)
})

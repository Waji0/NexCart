import { createFileRoute } from '@tanstack/react-router'
import { eq } from '@nexcart/db'
import { categories, products } from '@nexcart/db/schema'
import { getDb } from '../lib/db'

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: async () => {
        const baseUrl = (
          process.env.APP_URL ?? 'http://localhost:3000'
        ).replace(/\/+$/, '')

        const urls: Array<{ loc: string; lastmod?: string; priority: string }> =
          [
            { loc: `${baseUrl}/`, priority: '1.0' },
            { loc: `${baseUrl}/products`, priority: '0.9' },
            { loc: `${baseUrl}/search`, priority: '0.8' },
          ]

        try {
          const db = getDb()
          const [catRows, productRows] = await Promise.all([
            db
              .select({ slug: categories.slug, updatedAt: categories.updatedAt })
              .from(categories),
            db
              .select({ slug: products.slug, updatedAt: products.updatedAt })
              .from(products)
              .where(eq(products.status, 'active')),
          ])

          for (const cat of catRows) {
            urls.push({
              loc: `${baseUrl}/categories/${encodeURIComponent(cat.slug)}`,
              lastmod: cat.updatedAt.toISOString(),
              priority: '0.8',
            })
          }

          for (const product of productRows) {
            urls.push({
              loc: `${baseUrl}/products/${encodeURIComponent(product.slug)}`,
              lastmod: product.updatedAt.toISOString(),
              priority: '0.8',
            })
          }
        } catch {
          // Return static sitemap entries if DB is temporarily unreachable
        }

        const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (entry) =>
      `  <url>
    <loc>${escapeXml(entry.loc)}</loc>${entry.lastmod ? `\n    <lastmod>${entry.lastmod}</lastmod>` : ''}
    <priority>${entry.priority}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>`

        return new Response(xml, {
          status: 200,
          headers: {
            'content-type': 'application/xml; charset=utf-8',
            'cache-control': 'public, max-age=300',
          },
        })
      },
    },
  },
})

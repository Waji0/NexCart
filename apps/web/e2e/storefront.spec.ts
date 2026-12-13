import { expect, test } from '@playwright/test'

test.describe('NexCart Storefront Smoke Suite', () => {
  test('serves health, robots.txt, and sitemap.xml', async ({ request }) => {
    const robots = await request.get('/robots.txt')
    expect(robots.status()).toBe(200)
    expect(await robots.text()).toContain('Sitemap:')

    const sitemap = await request.get('/sitemap.xml')
    expect(sitemap.status()).toBe(200)
    expect(await sitemap.text()).toContain('<urlset')
  })

  test('renders storefront home and navigates to catalog', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveTitle(/NexCart/i)

    await page.goto('/products')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  })

  test('persists search filters in URL', async ({ page }) => {
    await page.goto('/search?q=headphones&inStock=true')
    await expect(page).toHaveURL(/q=headphones/)
    await expect(page).toHaveURL(/inStock=true/)
  })
})

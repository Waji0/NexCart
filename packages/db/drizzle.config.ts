import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  schema: './src/schema/index.ts',
  out: './migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url:
      process.env.DATABASE_URL ??
      'postgresql://nexcart:nexcart_dev_password@localhost:5432/nexcart',
  },
  verbose: true,
  strict: true,
})

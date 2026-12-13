import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { isAdminRole } from '@nexcart/core/roles'
import { getAuth } from '../../../lib/auth'
import { enforceRateLimitAsync } from '../../../lib/rate-limit.server'
import {
  createPresignedImageUpload,
  MAX_IMAGE_UPLOAD_BYTES,
} from '../../../lib/storage.server'

const presignSchema = z.object({
  folder: z.enum(['products', 'reviews', 'avatars']),
  contentType: z.enum([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/avif',
  ]),
  sizeBytes: z.number().int().min(1).max(MAX_IMAGE_UPLOAD_BYTES),
})

export const Route = createFileRoute('/api/uploads/presign')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          await enforceRateLimitAsync({
            namespace: 'uploads-presign',
            limit: 15,
            windowMs: 60_000,
          })
        } catch (err) {
          return new Response(
            JSON.stringify({
              error:
                err instanceof Error ? err.message : 'Rate limit exceeded.',
            }),
            { status: 429, headers: { 'content-type': 'application/json' } },
          )
        }

        const session = await getAuth().api.getSession({
          headers: request.headers,
        })
        if (!session?.user) {
          return new Response(JSON.stringify({ error: 'Unauthorized' }), {
            status: 401,
            headers: { 'content-type': 'application/json' },
          })
        }

        let input: z.infer<typeof presignSchema>
        try {
          input = presignSchema.parse(await request.json())
        } catch {
          return new Response(
            JSON.stringify({ error: 'Invalid upload metadata.' }),
            { status: 400, headers: { 'content-type': 'application/json' } },
          )
        }

        const role = (session.user as { role?: string }).role
        if (input.folder === 'products' && !isAdminRole(role)) {
          return new Response(
            JSON.stringify({
              error: 'Admin role required for product image uploads.',
            }),
            { status: 403, headers: { 'content-type': 'application/json' } },
          )
        }

        try {
          const result = await createPresignedImageUpload(input)
          if (!result) {
            return new Response(
              JSON.stringify({
                error:
                  'Cloudflare R2 storage is not configured (set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME).',
              }),
              { status: 503, headers: { 'content-type': 'application/json' } },
            )
          }

          return new Response(JSON.stringify(result), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          })
        } catch (err) {
          return new Response(
            JSON.stringify({
              error:
                err instanceof Error
                  ? err.message
                  : 'Failed to create upload URL.',
            }),
            { status: 400, headers: { 'content-type': 'application/json' } },
          )
        }
      },
    },
  },
})

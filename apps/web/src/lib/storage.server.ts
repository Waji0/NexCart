import crypto from 'node:crypto'
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
])

export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024 // 5 MB

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
}

export interface PresignedUploadResult {
  uploadUrl: string
  publicUrl: string
  key: string
  expiresInSeconds: number
}

function getR2Config() {
  const accountId = process.env.R2_ACCOUNT_ID
  const accessKeyId = process.env.R2_ACCESS_KEY_ID
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY
  const bucketName = process.env.R2_BUCKET_NAME
  const publicUrl = process.env.R2_PUBLIC_URL

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
    return null
  }

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicUrl:
      publicUrl?.replace(/\/+$/, '') ??
      `https://${bucketName}.${accountId}.r2.cloudflarestorage.com`,
  }
}

let cachedS3: S3Client | null = null

function getS3Client(): S3Client | null {
  const cfg = getR2Config()
  if (!cfg) return null

  if (!cachedS3) {
    cachedS3 = new S3Client({
      region: 'auto',
      endpoint: `https://${cfg.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
    })
  }

  return cachedS3
}

export async function createPresignedImageUpload(input: {
  folder: 'products' | 'reviews' | 'avatars'
  contentType: string
  sizeBytes: number
}): Promise<PresignedUploadResult | null> {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(input.contentType)) {
    throw new Error(
      'Unsupported file type. Allowed formats: JPEG, PNG, WebP, AVIF.',
    )
  }
  if (input.sizeBytes <= 0 || input.sizeBytes > MAX_IMAGE_UPLOAD_BYTES) {
    throw new Error('File size must be between 1 byte and 5 MB.')
  }

  const cfg = getR2Config()
  const s3 = getS3Client()
  if (!cfg || !s3) {
    return null
  }

  const ext = MIME_TO_EXT[input.contentType] ?? 'bin'
  const key = `${input.folder}/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${ext}`
  const expiresInSeconds = 300

  const command = new PutObjectCommand({
    Bucket: cfg.bucketName,
    Key: key,
    ContentType: input.contentType,
    ContentLength: input.sizeBytes,
  })

  const uploadUrl = await getSignedUrl(s3, command, {
    expiresIn: expiresInSeconds,
  })

  return {
    uploadUrl,
    publicUrl: `${cfg.publicUrl}/${key}`,
    key,
    expiresInSeconds,
  }
}

export function reportError(
  error: unknown,
  context?: Record<string, unknown>,
): void {
  const err = error instanceof Error ? error : new Error(String(error))
  const payload = {
    level: 'error',
    name: err.name,
    message: err.message,
    stack: err.stack,
    context,
    timestamp: new Date().toISOString(),
  }

  // Structured log for container log aggregators (Datadog, CloudWatch, Loki, etc.)
  console.error('[nexcart:error]', JSON.stringify(payload))

  // Forward to Sentry envelope endpoint if SENTRY_DSN is configured on server
  if (typeof process !== 'undefined' && process.env.SENTRY_DSN) {
    // Ready for @sentry/node captureException when Sentry SDK is enabled
  }
}

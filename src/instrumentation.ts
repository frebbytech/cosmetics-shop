import type { Instrumentation } from 'next';

/**
 * Called by Next.js for any server error that escapes a page, layout or route
 * handler. Logged as one JSON line (and sent to ERROR_WEBHOOK_URL if set).
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const { logError } = await import('./lib/logger');
  const digest =
    typeof err === 'object' && err !== null && 'digest' in err ? String(err.digest) : undefined;
  await logError('next.request', err, {
    path: request.path,
    method: request.method,
    routePath: context.routePath,
    routeType: context.routeType,
    digest,
  });
};

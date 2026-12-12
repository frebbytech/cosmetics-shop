/**
 * Structured server-side logging.
 *
 * Every entry is a single JSON line so it can be searched in Netlify's function
 * logs (or a log drain). If ERROR_WEBHOOK_URL is set (for example a Slack or
 * Discord incoming webhook), errors are also posted there so someone actually
 * hears about them.
 */

type LogExtra = Record<string, unknown>;

function describeError(err: unknown): { message: string; code?: string; stack?: string; cause?: string } {
  if (err instanceof Error) {
    const withCode = err as Error & { code?: string; cause?: { message?: string; code?: string } };
    return {
      message: err.message,
      code: withCode.code ?? withCode.cause?.code,
      stack: err.stack?.split('\n').slice(0, 6).join('\n'),
      cause: withCode.cause?.message,
    };
  }
  return { message: String(err) };
}

function getWebhookUrl(): string | null {
  const url = process.env.ERROR_WEBHOOK_URL?.trim();
  if (!url || !url.startsWith('https://')) return null;
  return url;
}

async function notifyWebhook(text: string): Promise<void> {
  const url = getWebhookUrl();
  if (!url) return;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // `text` works for Slack, `content` for Discord.
      body: JSON.stringify({ text, content: text.slice(0, 1900) }),
      signal: controller.signal,
    });
    clearTimeout(timer);
  } catch {
    // Never let alerting break the request.
  }
}

export function logInfo(scope: string, message: string, extra?: LogExtra): void {
  console.log(JSON.stringify({ level: 'info', scope, message, ...extra, ts: new Date().toISOString() }));
}

export function logWarn(scope: string, message: string, extra?: LogExtra): void {
  console.warn(JSON.stringify({ level: 'warn', scope, message, ...extra, ts: new Date().toISOString() }));
}

export async function logError(scope: string, err: unknown, extra?: LogExtra): Promise<void> {
  const details = describeError(err);
  console.error(
    JSON.stringify({ level: 'error', scope, ...details, ...extra, ts: new Date().toISOString() })
  );
  await notifyWebhook(`[BeauTen] ${scope}: ${details.message}${details.code ? ` (${details.code})` : ''}`);
}

/**
 * For API route catch blocks. A malformed JSON body is the client's fault, so it is
 * logged as a warning without alerting; anything else is a real server error.
 */
export async function logRouteError(route: string, err: unknown): Promise<void> {
  if (err instanceof SyntaxError) {
    logWarn(route, 'Malformed request body.', { error: err.message });
    return;
  }
  await logError(route, err);
}

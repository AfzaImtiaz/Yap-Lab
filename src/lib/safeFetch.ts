export async function safePostJson<T = Record<string, unknown>>(
  url: string,
  body?: unknown,
  fallbackErrorMessage = 'Request failed. Please try again.'
): Promise<T> {
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });

    const rawText = await res.text();
    const trimmed = rawText.trim();
    const looksLikeHtml =
      trimmed.toLowerCase().startsWith('<!doctype') ||
      trimmed.toLowerCase().startsWith('<html') ||
      trimmed.startsWith('<');

    if (looksLikeHtml) {
      const transientGateway =
        res.status === 502 || res.status === 503 || res.status === 504 || res.status === 429;
      if (attempt < maxAttempts && transientGateway) {
        await new Promise((r) => setTimeout(r, 900));
        continue;
      }
      throw new Error(
        `The API returned an HTML page instead of JSON (HTTP ${res.status}). This usually happens after a brief server restart or gateway timeout—please click Retry.`
      );
    }

    let parsed: Record<string, unknown> = {};
    if (trimmed.length > 0) {
      try {
        parsed = JSON.parse(trimmed) as Record<string, unknown>;
      } catch {
        if (attempt < maxAttempts && res.status >= 500) {
          await new Promise((r) => setTimeout(r, 900));
          continue;
        }
        throw new Error(
          `Unexpected response format from server (HTTP ${res.status}). Please retry.`
        );
      }
    }

    if (!res.ok) {
      const errObj = parsed.error as { message?: string; retryable?: boolean } | undefined;
      const transientGateway =
        res.status === 502 ||
        res.status === 503 ||
        res.status === 504 ||
        (res.status === 429 && errObj?.retryable !== false);
      if (attempt < maxAttempts && transientGateway) {
        await new Promise((r) => setTimeout(r, 900));
        continue;
      }
      const msg =
        (typeof errObj?.message === 'string' && errObj.message) ||
        (typeof parsed.message === 'string' && parsed.message) ||
        fallbackErrorMessage;
      throw new Error(msg);
    }

    return parsed as T;
  }

  throw new Error(fallbackErrorMessage);
}

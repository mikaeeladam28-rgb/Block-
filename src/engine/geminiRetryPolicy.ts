export const PRIMARY_GEMINI_MODEL = 'gemini-4-hydrogen';
export const FALLBACK_GEMINI_MODEL = 'gemini-3.1-flash-lite';

export function extractRetryDelaySeconds(msg: string): number | null {
  const secMatch = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i.exec(msg);
  if (secMatch) {
    const parsed = Number(secMatch[1]);
    if (Number.isFinite(parsed)) return parsed;
  }
  const textMatch = /retry\s+in\s+(?:(\d+)h)?\s*(?:(\d+)m)?\s*(\d+(?:\.\d+)?)s/i.exec(msg);
  if (textMatch) {
    const h = Number(textMatch[1] || 0);
    const m = Number(textMatch[2] || 0);
    const s = Number(textMatch[3] || 0);
    return h * 3600 + m * 60 + s;
  }
  return null;
}

export function isQuotaOrRateLimitError(msg: string): boolean {
  return /\b429\b|RESOURCE_EXHAUSTED|quota\s+exceeded|rate[_ -]?limit/i.test(msg);
}

export function isDailyQuotaExhaustedError(msg: string): boolean {
  if (!isQuotaOrRateLimitError(msg)) return false;
  if (/GenerateRequestsPerDay|PerDay|per\s+day|limit:\s*0\b/i.test(msg)) {
    return true;
  }
  const delaySec = extractRetryDelaySeconds(msg);
  return delaySec !== null && delaySec >= 60;
}

export function isTransientBackoffError(msg: string): boolean {
  if (/503|UNAVAILABLE|high demand|temporarily/i.test(msg)) {
    return true;
  }
  return isQuotaOrRateLimitError(msg) && !isDailyQuotaExhaustedError(msg);
}

export function shouldFailoverModel(msg: string): boolean {
  return (
    isDailyQuotaExhaustedError(msg) ||
    isQuotaOrRateLimitError(msg) ||
    /\b404\b|NOT_FOUND/i.test(msg)
  );
}

export class GeminiModelTracker {
  private readonly cooldownUntilMs = new Map<string, number>();

  markExhausted(model: string, errMsg: string, now = Date.now()): void {
    const delaySec = extractRetryDelaySeconds(errMsg);
    // Cap in-memory skip window to 30 min so quota resets or key updates recover quickly
    const cooldownMs =
      delaySec && delaySec >= 60
        ? Math.min(delaySec * 1000, 30 * 60 * 1000)
        : 10 * 60 * 1000;
    this.cooldownUntilMs.set(model, now + cooldownMs);
  }

  getCandidateModels(now = Date.now()): string[] {
    const all = [PRIMARY_GEMINI_MODEL, FALLBACK_GEMINI_MODEL];
    const available = all.filter((m) => (this.cooldownUntilMs.get(m) ?? 0) <= now);
    return available.length > 0 ? available : all;
  }
}

export function parseGeminiErrorResponse(raw: string): {
  statusCode: number;
  message: string;
} {
  let statusCode = 500;
  let friendly = raw;

  const jsonMatch = /\{[\s\S]*\}/.exec(raw);
  if (jsonMatch) {
    try {
      const parsedErr = JSON.parse(jsonMatch[0]) as {
        error?: {
          code?: number;
          message?: string;
          status?: string;
          details?: Array<{ reason?: string }>;
        };
      };
      const code = parsedErr?.error?.code;
      const status = parsedErr?.error?.status || '';
      const msg = parsedErr?.error?.message || '';
      const reasons = (parsedErr?.error?.details ?? [])
        .map((d) => d.reason || '')
        .join(' ');
      const isKeyError =
        code === 401 ||
        code === 403 ||
        status === 'PERMISSION_DENIED' ||
        status === 'UNAUTHENTICATED' ||
        /API_KEY_INVALID|ACCESS_TOKEN_SCOPE_INSUFFICIENT/i.test(reasons) ||
        /api[_ ]?key/i.test(msg);

      if (code === 503 || status === 'UNAVAILABLE') {
        statusCode = 503;
        friendly =
          'AI service is temporarily busy. Please try again in a moment.';
      } else if (code === 429 || status === 'RESOURCE_EXHAUSTED') {
        statusCode = 429;
        friendly =
          'Free-tier AI quota limit reached. Please wait for the quota to reset or select a billing-enabled API key in Settings > Secrets.';
      } else if (isKeyError) {
        statusCode = code === 401 || code === 403 ? code : 400;
        const detail = msg ? ` (${msg})` : '';
        friendly = `Please verify your Gemini API key in Settings > Secrets.${detail}`;
      } else if (msg) {
        statusCode = typeof code === 'number' && code >= 400 ? code : 500;
        friendly = msg;
      }
    } catch {
      // Fall through to plain-string matching below
    }
  }

  if (friendly === raw) {
    if (/503|UNAVAILABLE|high demand/i.test(raw)) {
      statusCode = 503;
      friendly =
        'AI service is temporarily busy. Please try again in a moment.';
    } else if (isQuotaOrRateLimitError(raw)) {
      statusCode = 429;
      friendly =
        'Free-tier AI quota limit reached. Please wait for the quota to reset or select a billing-enabled API key in Settings > Secrets.';
    } else if (/API_KEY_INVALID|PERMISSION_DENIED|UNAUTHENTICATED|api[_ ]?key/i.test(raw)) {
      statusCode = 403;
      friendly = 'Please verify your Gemini API key in Settings > Secrets.';
    }
  }

  return { statusCode, message: friendly };
}

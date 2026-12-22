import type { SupplierProvider } from "./types";
import { AppError, createLogger } from "@tramea/shared";

const logger = createLogger("supplier-core");

/**
 * Adapter Registry for Miterline.
 * Allows plugging in Mock, AliExpress, CJ, Zendrop, or custom wholesale suppliers without touching UI/order code.
 */
class SupplierRegistry {
  private readonly providers = new Map<string, SupplierProvider>();

  register(provider: SupplierProvider): void {
    this.providers.set(provider.adapterKey, provider);
  }

  get(adapterKey: string): SupplierProvider {
    const provider = this.providers.get(adapterKey);
    if (!provider) {
      throw new AppError(
        "SUPPLIER_ADAPTER_NOT_FOUND",
        `No supplier adapter registered for "${adapterKey}".`,
        404
      );
    }
    return provider;
  }

  list(): SupplierProvider[] {
    return Array.from(this.providers.values());
  }
}

export const supplierRegistry = new SupplierRegistry();

/**
 * Generic exponential backoff retry wrapper for supplier API calls.
 */
export async function withSupplierRetry<T>(
  operationName: string,
  fn: () => Promise<T>,
  opts: { maxAttempts?: number; baseDelayMs?: number } = {}
): Promise<T> {
  const maxAttempts = opts.maxAttempts ?? 3;
  const baseDelayMs = opts.baseDelayMs ?? 150;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const isNonRetryable =
        err instanceof AppError && (err.statusCode === 400 || err.statusCode === 401 || err.statusCode === 403 || err.statusCode === 404);
      if (isNonRetryable || attempt === maxAttempts) {
        throw err;
      }
      const delay = baseDelayMs * 2 ** (attempt - 1);
      logger.warn("Supplier call failed; retrying with backoff", {
        operationName,
        attempt,
        delayMs: delay,
      });
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastError;
}

/**
 * Simple in-memory per-provider token bucket rate limiter (Redis-backed variant can replace in multi-node prod).
 */
const bucketMap = new Map<string, { tokens: number; lastRefill: number }>();

export function checkSupplierRateLimit(providerKey: string, maxPerMinute = 60): boolean {
  const now = Date.now();
  const current = bucketMap.get(providerKey) ?? { tokens: maxPerMinute, lastRefill: now };
  const elapsedMin = (now - current.lastRefill) / 60_000;
  const refilled = Math.min(maxPerMinute, current.tokens + elapsedMin * maxPerMinute);
  if (refilled < 1) {
    bucketMap.set(providerKey, { tokens: refilled, lastRefill: now });
    return false;
  }
  bucketMap.set(providerKey, { tokens: refilled - 1, lastRefill: now });
  return true;
}

export * from "./types";
export * from "./pricing";
export * from "./vault";

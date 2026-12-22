import { createLogger } from "@tramea/shared";
import { decryptCredentialPayload } from "@tramea/supplier-core";

const logger = createLogger("integrations-vault");

/**
 * Safely decrypts an IntegrationCredential row.
 * If a placeholder row was seeded locally with a different ENCRYPTION_KEY than the current
 * runtime (e.g. Vercel production), returns {} so callers fall back to env vars and re-encrypt
 * cleanly on the next save or OAuth authorization.
 */
export function safeDecryptCredentials(
  rec:
    | {
        providerKey: string;
        encryptedPayload: string;
        iv: string;
        authTag: string;
        keyHints?: unknown;
      }
    | null
    | undefined
): Record<string, string | undefined> {
  if (!rec) return {};
  try {
    return decryptCredentialPayload({
      encryptedPayload: rec.encryptedPayload,
      iv: rec.iv,
      authTag: rec.authTag,
    });
  } catch (err) {
    const hasSavedHints =
      rec.keyHints &&
      typeof rec.keyHints === "object" &&
      Object.values(rec.keyHints as Record<string, unknown>).some(Boolean);
    logger.warn(
      hasSavedHints
        ? "Stored credentials could not be decrypted with current ENCRYPTION_KEY; re-save or re-authorize to re-encrypt."
        : "Placeholder seeded row encrypted with a different local key; falling back to server env vars.",
      {
        providerKey: rec.providerKey,
        reason: err instanceof Error ? err.message : String(err),
      }
    );
    return {};
  }
}

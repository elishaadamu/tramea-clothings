import crypto from "node:crypto";
import { AppError } from "@tramea/shared";

const ALGORITHM = "aes-256-gcm";

function resolveKey(rawKey?: string): Buffer {
  const hex = (rawKey ?? process.env.ENCRYPTION_KEY ?? "").trim();
  if (/^[0-9a-fA-F]{64}$/.test(hex)) {
    return Buffer.from(hex, "hex");
  }
  if (process.env.NODE_ENV === "production") {
    throw new AppError(
      "ENCRYPTION_KEY_MISSING",
      "ENCRYPTION_KEY must be a 64-character hex string (32 bytes) in production.",
      500
    );
  }
  // Deterministic local dev fallback derived cleanly from a fixed dev marker
  return crypto.createHash("sha256").update("tramea-local-dev-vault-key").digest();
}

export interface EncryptedSecretBlob {
  encryptedPayload: string;
  iv: string;
  authTag: string;
}

export function encryptCredentialPayload(
  payload: Record<string, string | undefined>,
  hexKey?: string
): EncryptedSecretBlob {
  const key = resolveKey(hexKey);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const plaintext = JSON.stringify(payload);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    encryptedPayload: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
  };
}

export function decryptCredentialPayload(
  blob: EncryptedSecretBlob,
  hexKey?: string
): Record<string, string | undefined> {
  const key = resolveKey(hexKey);
  const iv = Buffer.from(blob.iv, "base64");
  const authTag = Buffer.from(blob.authTag, "base64");
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(blob.encryptedPayload, "base64")),
    decipher.final(),
  ]);
  return JSON.parse(decrypted.toString("utf8")) as Record<string, string | undefined>;
}

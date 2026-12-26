import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const VERSION = "v1";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

function encryptionKey(): Buffer {
  const raw = process.env.XIAV_PAYMENT_ENCRYPTION_KEY?.trim();
  if (!raw) throw new Error("XiAV payment encryption is not configured.");

  let key: Buffer;
  if (/^[a-f0-9]{64}$/i.test(raw)) {
    key = Buffer.from(raw, "hex");
  } else {
    key = Buffer.from(raw, "base64");
  }

  if (key.length !== 32) {
    throw new Error("XIAV_PAYMENT_ENCRYPTION_KEY must encode exactly 32 bytes.");
  }
  return key;
}

/** AES-256-GCM authenticated encryption. The master key is never stored in Postgres. */
export function encryptPaymentCredentials(value: {
  consumerKey: string;
  consumerSecret: string;
}): string {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const plaintext = Buffer.from(JSON.stringify(value), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [
    VERSION,
    iv.toString("base64url"),
    tag.toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".");
}

export function decryptPaymentCredentials(envelope: string): {
  consumerKey: string;
  consumerSecret: string;
} {
  const [version, ivText, tagText, ciphertextText, extra] = envelope.split(".");
  if (version !== VERSION || !ivText || !tagText || !ciphertextText || extra) {
    throw new Error("Stored payment credentials have an unsupported format.");
  }

  const iv = Buffer.from(ivText, "base64url");
  const tag = Buffer.from(tagText, "base64url");
  const ciphertext = Buffer.from(ciphertextText, "base64url");
  if (iv.length !== IV_LENGTH || tag.length !== AUTH_TAG_LENGTH || ciphertext.length === 0) {
    throw new Error("Stored payment credentials are incomplete.");
  }

  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  const parsed = JSON.parse(plaintext.toString("utf8")) as Record<string, unknown>;

  if (
    typeof parsed.consumerKey !== "string" ||
    typeof parsed.consumerSecret !== "string" ||
    !parsed.consumerKey ||
    !parsed.consumerSecret
  ) {
    throw new Error("Stored payment credentials are invalid.");
  }

  return { consumerKey: parsed.consumerKey, consumerSecret: parsed.consumerSecret };
}

export function createPublicPaymentToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashPublicPaymentToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

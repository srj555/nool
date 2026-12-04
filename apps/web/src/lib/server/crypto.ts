import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
} from "node:crypto";

export function seal(value: unknown, secret: string): string {
  if (secret.length < 32)
    throw new Error("A strong session secret is required");
  const iv = randomBytes(12);
  const cipher = createCipheriv(
    "aes-256-gcm",
    createHash("sha256").update(secret).digest(),
    iv,
  );
  const bytes = Buffer.concat([
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final(),
  ]);
  return [iv, cipher.getAuthTag(), bytes]
    .map((part) => part.toString("base64url"))
    .join(".");
}
export function unseal<T>(value: string | undefined, secret: string): T | null {
  if (!value || secret.length < 32 || value.length > 12000) return null;
  try {
    const parts = value.split(".");
    if (parts.length !== 3) return null;
    const [iv, tag, bytes] = parts.map((part) =>
      Buffer.from(part, "base64url"),
    );
    if (iv.length !== 12 || tag.length !== 16) return null;
    const cipher = createDecipheriv(
      "aes-256-gcm",
      createHash("sha256").update(secret).digest(),
      iv,
    );
    cipher.setAuthTag(tag);
    return JSON.parse(
      Buffer.concat([cipher.update(bytes), cipher.final()]).toString("utf8"),
    ) as T;
  } catch {
    return null;
  }
}
export function digest(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}
export function privateDigest(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value).digest("hex");
}
export function randomToken(): string {
  return randomBytes(32).toString("base64url");
}

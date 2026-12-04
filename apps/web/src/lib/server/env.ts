import "server-only";
import { unavailable } from "./errors";

export function environment() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "";
  const secretKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    "";
  const sessionSecret = process.env.SESSION_SECRET || "";
  const origin = process.env.APP_ORIGIN?.replace(/\/$/, "") || "";
  const whatsapp = process.env.NOOL_WHATSAPP_NUMBER?.trim() || "";
  let validUrl = false;
  let validOrigin = false;
  try {
    const parsed = new URL(url);
    validUrl =
      parsed.protocol === "https:" &&
      /^[a-z0-9-]+\.supabase\.co$/.test(parsed.hostname) &&
      !parsed.port &&
      parsed.pathname === "/" &&
      !parsed.search &&
      !parsed.hash &&
      !parsed.username &&
      !parsed.password;
  } catch {
    /* fail closed */
  }
  try {
    const parsed = new URL(origin);
    validOrigin =
      parsed.origin === origin &&
      (parsed.protocol === "https:" ||
        (process.env.NODE_ENV !== "production" &&
          ["localhost", "127.0.0.1"].includes(parsed.hostname)));
  } catch {
    /* fail closed */
  }
  const notPlaceholder = (value: string) =>
    value.length >= 20 &&
    !/^(your[_ -]|example|change[_ -]?me|replace[_ -])/i.test(value);
  const configured =
    validUrl &&
    validOrigin &&
    notPlaceholder(publishableKey) &&
    notPlaceholder(secretKey) &&
    notPlaceholder(sessionSecret) &&
    sessionSecret.length >= 32;
  return {
    url,
    publishableKey,
    secretKey,
    sessionSecret,
    origin,
    whatsapp,
    configured,
    whatsappConfigured: /^[1-9]\d{7,14}$/.test(whatsapp),
    commerceEnabled: process.env.NOOL_COMMERCE_ENABLED === "true",
  };
}
export function requireEnvironment() {
  const env = environment();
  if (!env.configured)
    unavailable(
      "Secure account and order services are not configured yet. No information has been submitted.",
    );
  return env;
}

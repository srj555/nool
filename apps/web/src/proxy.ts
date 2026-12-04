import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  const nonce = crypto.randomUUID().replaceAll("-", "");
  const development = process.env.NODE_ENV !== "production";
  const qaFrames =
    process.env.NOOL_QA_HARNESS === "true" &&
    process.env.NOOL_COMMERCE_ENABLED !== "true";
  let mediaOrigin = "";
  try {
    const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || "");
    if (url.protocol === "https:" && url.hostname.endsWith(".supabase.co"))
      mediaOrigin = url.origin;
  } catch {
    /* No external media source until a project is configured. */
  }
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob:${mediaOrigin ? ` ${mediaOrigin}` : ""}`,
    "font-src 'self'",
    `connect-src 'self'${development ? " ws: wss:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    qaFrames ? "frame-ancestors 'self'" : "frame-ancestors 'none'",
    ...(development ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", qaFrames ? "SAMEORIGIN" : "DENY");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=()",
  );
  if (!development)
    response.headers.set("Strict-Transport-Security", "max-age=31536000");
  if (
    process.env.NOOL_COMMERCE_ENABLED !== "true" ||
    /^\/(admin|account|login|request|api)(\/|$)/.test(request.nextUrl.pathname)
  ) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  if (
    /^\/(admin|account|login|request|api)(\/|$)/.test(request.nextUrl.pathname)
  ) {
    response.headers.set("Cache-Control", "private, no-store");
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|img/).*)"],
};

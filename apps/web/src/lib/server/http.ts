import "server-only";
import { AppError } from "./errors";
import { environment } from "./env";

export class RequestContext {
  readonly cookies = new Map<string, string>();
  readonly outgoingCookies: string[] = [];
  constructor(readonly request: Request) {
    for (const pair of (request.headers.get("cookie") || "").split(";")) {
      const separator = pair.indexOf("=");
      if (separator > 0)
        this.cookies.set(
          pair.slice(0, separator).trim(),
          pair.slice(separator + 1).trim(),
        );
    }
  }
  cookieName(name: string) {
    return new URL(this.request.url).protocol === "https:"
      ? `__Host-${name}`
      : name;
  }
  readCookie(name: string) {
    return this.cookies.get(this.cookieName(name));
  }
  setCookie(name: string, value: string, maxAge: number) {
    const secure = new URL(this.request.url).protocol === "https:";
    this.outgoingCookies.push(
      `${this.cookieName(name)}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`,
    );
  }
  json(data: unknown, status = 200) {
    const headers = new Headers({
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "private, no-store, max-age=0",
      Pragma: "no-cache",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      Vary: "Cookie, Origin",
    });
    for (const cookie of this.outgoingCookies)
      headers.append("Set-Cookie", cookie);
    return new Response(JSON.stringify(data), { status, headers });
  }
}
export function assertSameOrigin(
  request: Request,
  contentType = "application/json",
) {
  const env = environment();
  const origin = request.headers.get("origin");
  const allowed = new Set<string>();
  if (env.origin) allowed.add(env.origin);
  // The demo has no fixed public address; its own host is the only allowed origin.
  if (env.demo) allowed.add(new URL(request.url).origin);
  if (process.env.VERCEL_URL) allowed.add(`https://${process.env.VERCEL_URL}`);
  const local = new URL(request.url);
  if (
    process.env.NODE_ENV !== "production" &&
    ["localhost", "127.0.0.1"].includes(local.hostname)
  )
    allowed.add(local.origin);
  if (
    !origin ||
    !allowed.has(origin) ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    throw new AppError(
      403,
      "ORIGIN_REJECTED",
      "Open NOOL directly to complete this action.",
    );
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith(contentType)
  )
    throw new AppError(
      415,
      "JSON_REQUIRED",
      "Submit this action using the NOOL form.",
    );
}
export async function readJson(request: Request): Promise<unknown> {
  if (Number(request.headers.get("content-length") || 0) > 32768)
    throw new AppError(413, "PAYLOAD_TOO_LARGE", "This request is too large.");
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > 32768)
    throw new AppError(413, "PAYLOAD_TOO_LARGE", "This request is too large.");
  try {
    return JSON.parse(raw);
  } catch {
    throw new AppError(
      400,
      "INVALID_JSON",
      "Please check the information and try again.",
    );
  }
}

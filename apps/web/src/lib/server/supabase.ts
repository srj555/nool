import "server-only";
import { AppError } from "./errors";
import { requireEnvironment } from "./env";

type FetchOptions = {
  method?: string;
  body?: unknown;
  token?: string;
  privileged?: boolean;
  extraHeaders?: Record<string, string>;
};
export async function supabase<T>(
  path: string,
  options: FetchOptions = {},
): Promise<T> {
  const env = requireEnvironment();
  const headers: Record<string, string> = {
    apikey: options.privileged ? env.secretKey : env.publishableKey,
    "Content-Type": "application/json",
    ...options.extraHeaders,
  };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  else if (options.privileged && !env.secretKey.startsWith("sb_secret_"))
    headers.Authorization = `Bearer ${env.secretKey}`;
  let response: Response;
  try {
    response = await fetch(`${env.url}${path}`, {
      method: options.method || "GET",
      headers,
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new AppError(
      503,
      "BACKEND_UNAVAILABLE",
      "Our secure service is temporarily unavailable. Please try again shortly.",
    );
  }
  const raw = await response.text();
  let payload: unknown = null;
  try {
    payload = raw ? JSON.parse(raw) : null;
  } catch {
    /* upstream content is never shown */
  }
  if (!response.ok) {
    const data =
      payload && typeof payload === "object"
        ? (payload as Record<string, unknown>)
        : {};
    const message =
      typeof data.message === "string"
        ? data.message
        : typeof data.msg === "string"
          ? data.msg
          : "";
    const errors: Record<string, [number, string]> = {
      PRICE_CHANGED: [
        409,
        "A price has changed. Review your bag before submitting again.",
      ],
      INSUFFICIENT_STOCK: [
        409,
        "One of these variants no longer has the requested quantity.",
      ],
      VARIANT_UNAVAILABLE: [
        409,
        "One of these variants is no longer available.",
      ],
      IDEMPOTENCY_CONFLICT: [
        409,
        "This submission reference was already used for a different request. Please review your bag.",
      ],
      VERSION_CONFLICT: [
        409,
        "This request changed in another session. Refresh before continuing.",
      ],
      INVALID_TRANSITION: [
        409,
        "This status change is not available for the current request.",
      ],
      REQUEST_EXPIRED: [
        409,
        "This request has expired. Create a new request with current availability.",
      ],
      QUOTE_REQUIRED: [
        409,
        "Create a delivery quote before confirming this request.",
      ],
      CUSTOMER_ACCEPTANCE_REQUIRED: [
        400,
        "Confirm that the customer accepted this quote.",
      ],
      PUBLISH_REQUIREMENTS: [
        409,
        "Add approved photography, an active boutique and complete variants before publishing.",
      ],
      STAFF_REQUIRED: [
        403,
        "You do not have permission to perform this action.",
      ],
      STAFF_SESSION_EXPIRED: [
        401,
        "Your staff session has expired. Sign in again with your invited email.",
      ],
      ORDERING_DISABLED: [
        503,
        "Ordering is not open yet. No request has been submitted.",
      ],
      REQUEST_LIMIT_REACHED: [
        429,
        "Please wait before creating another request. Your existing requests remain available.",
      ],
      MFA_REQUIRED: [
        403,
        "Complete your authenticator verification to continue.",
      ],
      NOT_FOUND: [404, "This record is not available."],
      INVALID_INPUT: [400, "Please check the submitted information."],
    };
    for (const [code, [status, safeMessage]] of Object.entries(errors))
      if (message.includes(code)) throw new AppError(status, code, safeMessage);
    if (data.code === "23505")
      throw new AppError(
        409,
        "RECORD_CONFLICT",
        "This reference is already in use. Check your saved requests or choose a new catalogue identifier.",
      );
    if (response.status === 429)
      throw new AppError(
        429,
        "RATE_LIMITED",
        "Please wait a few minutes before trying again.",
      );
    if (response.status === 401)
      throw new AppError(401, "AUTH_REQUIRED", "Please sign in again.");
    if (response.status === 403 || data.code === "42501")
      throw new AppError(
        403,
        "ACCESS_DENIED",
        "You do not have permission to perform this action.",
      );
    if (
      path.startsWith("/auth/") &&
      response.status >= 400 &&
      response.status < 500
    )
      throw new AppError(
        400,
        "AUTH_FAILED",
        "The code could not be verified. Check the code or request a new one.",
      );
    throw new AppError(
      503,
      "BACKEND_UNAVAILABLE",
      "Our secure service is not ready to complete this action. Please try again later.",
    );
  }
  return payload as T;
}
export function rpc<T>(
  name: string,
  body: Record<string, unknown>,
  options: Omit<FetchOptions, "body" | "method"> = {},
): Promise<T> {
  return supabase<T>(`/rest/v1/rpc/${name}`, {
    ...options,
    method: "POST",
    body,
  });
}

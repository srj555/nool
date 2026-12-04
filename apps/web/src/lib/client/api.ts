export type ApiError = {
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
};
export const PENDING_REQUEST_KEY = "nool.production.pending-request.v1";
export class ApiFailure extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 0,
  ) {
    super(message);
    this.name = "ApiFailure";
  }
}
export async function api<T>(
  path: string,
  options?: { method?: string; body?: unknown; signal?: AbortSignal },
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: options?.method || "GET",
      credentials: "same-origin",
      cache: "no-store",
      signal: options?.signal,
      headers:
        options?.body === undefined
          ? undefined
          : { "Content-Type": "application/json" },
      body:
        options?.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError")
      throw error;
    throw new ApiFailure(
      "NETWORK_ERROR",
      "We couldn’t connect. Check your connection and try again.",
    );
  }
  let result: { data?: T; error?: ApiError | null };
  try {
    result = await response.json();
  } catch {
    throw new ApiFailure(
      "INVALID_RESPONSE",
      "Something went wrong. Please try again.",
      response.status,
    );
  }
  if (!response.ok || result.error)
    throw new ApiFailure(
      result.error?.code || "REQUEST_FAILED",
      result.error?.message || "We couldn’t complete that. Please try again.",
      response.status,
    );
  if (result.data === undefined || result.data === null)
    throw new ApiFailure(
      "INVALID_RESPONSE",
      "Something went wrong. Please try again.",
      response.status,
    );
  return result.data;
}
export function friendlyError(error: unknown): string {
  if (error instanceof ApiFailure) {
    if (error.status === 503)
      return "This service isn’t open yet. Please check back soon.";
    if (error.status === 401) return "Please sign in again to continue.";
    if (error.status === 403)
      return "This action is available only to an authorized account.";
    if (error.status === 429)
      return "A few too many attempts. Please wait a little and try again.";
    if (error.status >= 500)
      return "We couldn’t complete that right now. Please try again shortly.";
    return error.message;
  }
  return "Something went wrong. Please try again.";
}
export type {
  Product,
  Variant,
  Boutique,
  Catalogue,
  PublicConfig as ShopConfig,
  SessionView as Session,
  RequestLine,
  RequestRecord,
} from "@/lib/contracts";
export type CartLine = {
  variantId: string;
  productId: string;
  quantity: number;
};
export function money(value: number) {
  return new Intl.NumberFormat("en-AE", {
    style: "currency",
    currency: "AED",
    minimumFractionDigits: value % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(value / 100);
}
export function validWhatsApp(url: unknown): url is string {
  if (typeof url !== "string") return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname === "wa.me" &&
      /^\/\d{6,15}$/.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}
export function isRequestExpired(request: {
  status: string;
  expiresAt?: string;
}): boolean {
  return (
    ["requested", "quoted"].includes(request.status) &&
    !!request.expiresAt &&
    new Date(request.expiresAt).getTime() <= Date.now()
  );
}
export function dubaiDate(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dubai",
  }).format(new Date(value));
}

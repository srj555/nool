import "server-only";
import { AppError } from "./errors";
import { requireEnvironment } from "./env";
import { privateDigest } from "./crypto";
import { rpc } from "./supabase";

export async function limit(
  scope: string,
  identity: string,
  maximum: number,
  seconds: number,
) {
  const env = requireEnvironment();
  const allowed = await rpc<boolean>(
    "nool_consume_rate_limit",
    {
      p_key: privateDigest(`${scope}:${identity}`, env.sessionSecret),
      p_limit: maximum,
      p_seconds: seconds,
    },
    { privileged: true },
  );
  if (!allowed)
    throw new AppError(
      429,
      "RATE_LIMITED",
      "Please wait a few minutes before trying again.",
    );
}
export function requestIp(request: Request): string {
  // Vercel must supply/overwrite this header; never expose the raw value to telemetry.
  return (
    request.headers.get("x-vercel-forwarded-for") ||
    request.headers.get("x-forwarded-for") ||
    "unknown"
  )
    .split(",")[0]
    .trim()
    .slice(0, 80);
}

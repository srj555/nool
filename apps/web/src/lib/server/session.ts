import "server-only";
import type { SessionView, StaffRole } from "../contracts";
import { AppError } from "./errors";
import { environment, requireEnvironment } from "./env";
import { digest, randomToken, seal, unseal } from "./crypto";
import type { RequestContext } from "./http";
import { rpc, supabase } from "./supabase";
import { DEMO_USERS, type DemoRole } from "./local-db";

type Tokens = {
  access_token: string;
  refresh_token: string;
  expires_in?: number;
  expires_at?: number;
};
type StoredSession = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  loggedAt: number;
  absoluteExpiresAt: number;
};
export type AuthUser = {
  id: string;
  email?: string;
  factors?: { id: string; factor_type: string; status: string }[];
};
export type Actor = {
  session: StoredSession;
  user: AuthUser;
  token: string;
  aal: string;
  sessionId: string;
};
export type Staff = { role: StaffRole; active: boolean };
const CUSTOMER_MAX_AGE = 7 * 24 * 60 * 60;
const emptySession: SessionView = {
  authenticated: false,
  user: null,
  staff: null,
  mfa: { required: false, enrolled: false },
};

export function storeTokens(
  ctx: RequestContext,
  tokens: Tokens,
  loggedAt = Date.now(),
): StoredSession {
  if (
    typeof tokens.access_token !== "string" ||
    typeof tokens.refresh_token !== "string"
  )
    throw new AppError(
      503,
      "AUTH_UNAVAILABLE",
      "Sign-in could not be completed. Please try again.",
    );
  const env = requireEnvironment();
  const session: StoredSession = {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiresAt: tokens.expires_at
      ? tokens.expires_at * 1000
      : Date.now() + (tokens.expires_in || 3600) * 1000,
    loggedAt,
    absoluteExpiresAt: loggedAt + CUSTOMER_MAX_AGE * 1000,
  };
  const encoded = seal(session, env.sessionSecret);
  if (encoded.length > 3800)
    throw new AppError(
      503,
      "AUTH_UNAVAILABLE",
      "This sign-in session could not be stored securely.",
    );
  ctx.setCookie(
    "nool-session",
    encoded,
    Math.max(0, Math.floor((session.absoluteExpiresAt - Date.now()) / 1000)),
  );
  return session;
}
type DemoSession = { userId: string; loggedAt: number };
/** Demo mode only: signs in as one of the seeded practice staff accounts. */
export function demoSignIn(ctx: RequestContext, role: DemoRole) {
  const env = requireEnvironment();
  if (!env.demo)
    throw new AppError(404, "NOT_FOUND", "This service is not available.");
  ctx.setCookie(
    "nool-demo",
    seal(
      { userId: DEMO_USERS[role].id, loggedAt: Date.now() } satisfies DemoSession,
      env.sessionSecret,
    ),
    8 * 60 * 60,
  );
  ctx.cookies.set(
    ctx.cookieName("nool-demo"),
    ctx.outgoingCookies.at(-1)!.split(";")[0].split("=").slice(1).join("="),
  );
}
function demoActor(ctx: RequestContext, secret: string): Actor | null {
  const stored = unseal<DemoSession>(ctx.readCookie("nool-demo"), secret);
  const account = Object.values(DEMO_USERS).find(
    (user) => user.id === stored?.userId,
  );
  if (!stored || !account || typeof stored.loggedAt !== "number") return null;
  return {
    session: {
      accessToken: "",
      refreshToken: "",
      expiresAt: stored.loggedAt + 8 * 60 * 60 * 1000,
      loggedAt: stored.loggedAt,
      absoluteExpiresAt: stored.loggedAt + 8 * 60 * 60 * 1000,
    },
    user: {
      id: account.id,
      email: account.email,
      factors: [{ id: account.session, factor_type: "totp", status: "verified" }],
    },
    token: `demo:${account.id}`,
    aal: "aal2",
    sessionId: account.session,
  };
}
export async function currentActor(ctx: RequestContext): Promise<Actor | null> {
  const env = environment();
  if (!env.configured) return null;
  if (env.demo) return demoActor(ctx, env.sessionSecret);
  let session = unseal<StoredSession>(
    ctx.readCookie("nool-session"),
    env.sessionSecret,
  );
  if (
    !session ||
    typeof session.accessToken !== "string" ||
    typeof session.refreshToken !== "string" ||
    typeof session.loggedAt !== "number" ||
    !(session.absoluteExpiresAt > Date.now())
  )
    return null;
  try {
    if (session.expiresAt < Date.now() + 60000) {
      const refreshed = await supabase<Tokens>(
        "/auth/v1/token?grant_type=refresh_token",
        { method: "POST", body: { refresh_token: session.refreshToken } },
      );
      session = storeTokens(ctx, refreshed, session.loggedAt);
    }
    // The identity provider validates this exact token before any decoded claim is used.
    const user = await supabase<AuthUser>("/auth/v1/user", {
      token: session.accessToken,
    });
    if (!user?.id)
      throw new AppError(401, "AUTH_REQUIRED", "Please sign in again.");
    let aal = "aal1";
    let sessionId = "";
    try {
      const claims = JSON.parse(
        Buffer.from(session.accessToken.split(".")[1], "base64url").toString(
          "utf8",
        ),
      );
      if (claims.aal === "aal2") aal = "aal2";
      if (
        typeof claims.session_id === "string" &&
        /^[0-9a-f-]{36}$/i.test(claims.session_id)
      )
        sessionId = claims.session_id;
    } catch {
      throw new AppError(401, "AUTH_REQUIRED", "Please sign in again.");
    }
    return { session, user, token: session.accessToken, aal, sessionId };
  } catch (error) {
    if (error instanceof AppError && [400, 401, 403].includes(error.status)) {
      ctx.setCookie("nool-session", "", 0);
      return null;
    }
    throw error;
  }
}
export async function staffFor(actor: Actor): Promise<Staff | null> {
  return rpc<Staff | null>(
    "nool_my_staff_membership",
    {},
    { token: actor.token },
  );
}
export async function requireStaff(
  ctx: RequestContext,
  roles: StaffRole[] = ["owner", "operations", "catalogue"],
  requireMfa = true,
): Promise<Actor & { staff: Staff }> {
  requireEnvironment();
  const actor = await currentActor(ctx);
  if (!actor)
    throw new AppError(
      401,
      "AUTH_REQUIRED",
      "Sign in with your invited staff email.",
    );
  const staff = await staffFor(actor);
  if (!staff?.active || !roles.includes(staff.role))
    throw new AppError(
      403,
      "STAFF_REQUIRED",
      "This account does not have access to this staff action.",
    );
  if (Date.now() - actor.session.loggedAt > 8 * 60 * 60 * 1000)
    throw new AppError(
      401,
      "STAFF_SESSION_EXPIRED",
      "Please sign in again to renew your staff session.",
    );
  if (requireMfa && actor.aal !== "aal2")
    throw new AppError(
      403,
      "MFA_REQUIRED",
      "Verify your authenticator code before accessing the workspace.",
    );
  return { ...actor, staff };
}
export async function sessionView(ctx: RequestContext): Promise<SessionView> {
  const actor = await currentActor(ctx);
  if (!actor) return emptySession;
  const staff = await staffFor(actor);
  if (
    staff?.active &&
    Date.now() - actor.session.loggedAt > 8 * 60 * 60 * 1000
  ) {
    ctx.setCookie("nool-session", "", 0);
    return emptySession;
  }
  const factor = actor.user.factors?.find(
    (item) => item.factor_type === "totp" && item.status === "verified",
  );
  const currentStaff = staff?.active ? staff : null;
  const needsMfa = Boolean(currentStaff && actor.aal !== "aal2");
  return {
    authenticated: true,
    user: { id: actor.user.id, email: actor.user.email || "" },
    staff: currentStaff
      ? {
          role: currentStaff.role,
          needsMfa,
          canAccess:
            !needsMfa &&
            Date.now() - actor.session.loggedAt <= 8 * 60 * 60 * 1000,
        }
      : null,
    mfa: {
      required: needsMfa,
      enrolled: Boolean(factor),
      ...(factor ? { factorId: factor.id } : {}),
    },
  };
}
export function guestHash(ctx: RequestContext, create = false): string | null {
  const env = requireEnvironment();
  let guest = unseal<{ token: string; expiresAt: number }>(
    ctx.readCookie("nool-guest"),
    env.sessionSecret,
  );
  if (
    !guest ||
    typeof guest.token !== "string" ||
    guest.token.length < 40 ||
    !(guest.expiresAt > Date.now())
  ) {
    if (!create) return null;
    guest = {
      token: randomToken(),
      expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
    };
    ctx.setCookie(
      "nool-guest",
      seal(guest, env.sessionSecret),
      30 * 24 * 60 * 60,
    );
  }
  return digest(guest.token);
}
export function authIntent(ctx: RequestContext, email?: string) {
  const env = requireEnvironment();
  if (email) {
    ctx.setCookie(
      "nool-signin",
      seal(
        { email, expiresAt: Date.now() + 10 * 60 * 1000 },
        env.sessionSecret,
      ),
      600,
    );
    return email;
  }
  const intent = unseal<{ email: string; expiresAt: number }>(
    ctx.readCookie("nool-signin"),
    env.sessionSecret,
  );
  return intent && intent.expiresAt > Date.now() ? intent.email : null;
}

"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { api, friendlyError, type Session } from "@/lib/client/api";
import type { MfaEnrollment } from "@/lib/contracts";
import { Icon } from "./icons";
import { useShop } from "./shop-provider";
export function AuthContent({ admin = false }: { admin?: boolean }) {
  const { config, loading, session, sessionLoading, refreshSession } =
      useShop(),
    router = useRouter();
  const [email, setEmail] = useState(""),
    [token, setToken] = useState(""),
    [sent, setSent] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [cooldown, setCooldown] = useState(0),
    [enrollment, setEnrollment] = useState<MfaEnrollment | null>(null),
    [showKey, setShowKey] = useState(false);
  const allowed = admin ? config?.staffAuthEnabled : config?.authEnabled,
    mfaRequired =
      admin &&
      session?.authenticated &&
      !!session.staff &&
      !session.staff.canAccess;
  const next = () => {
    if (admin) return "/admin";
    const candidate = new URLSearchParams(window.location.search).get("next");
    return candidate && ["/bag", "/account", "/shop"].includes(candidate)
      ? candidate
      : "/account";
  };
  useEffect(() => {
    if (session?.authenticated && (!admin || session.staff?.canAccess))
      router.replace(next());
  }, [session, admin, router]);
  useEffect(() => {
    if (!cooldown) return;
    const id = setTimeout(() => setCooldown((v) => Math.max(0, v - 1)), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);
  async function send(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!allowed || busy || cooldown) return;
    setBusy(true);
    setError("");
    try {
      await api<{ emailSent: boolean }>("/api/auth/otp", {
        method: "POST",
        body: { email: email.trim() },
      });
      setSent(true);
      setCooldown(60);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }
  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api<Session>("/api/auth/verify", {
        method: "POST",
        body: { email: email.trim(), token: token.trim() },
      });
      await refreshSession();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }
  async function signOut() {
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/logout", { method: "POST", body: {} });
      await refreshSession();
      setSent(false);
      setToken("");
      setEnrollment(null);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }
  async function enroll() {
    setBusy(true);
    setError("");
    try {
      setEnrollment(
        await api<MfaEnrollment>("/api/auth/mfa/enroll", {
          method: "POST",
          body: {},
        }),
      );
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }
  async function verifyMfa(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const factorId = enrollment?.factorId || session?.mfa.factorId;
    if (!factorId || busy) return;
    setBusy(true);
    setError("");
    try {
      await api<Session>("/api/auth/mfa/verify", {
        method: "POST",
        body: { factorId, code: token.trim() },
      });
      setEnrollment(null);
      setToken("");
      await refreshSession();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }
  const qr = enrollment?.qrCode
    ? enrollment.qrCode.startsWith("<svg")
      ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(enrollment.qrCode)}`
      : enrollment.qrCode.startsWith("data:image/")
        ? enrollment.qrCode
        : null
    : null;
  return (
    <div className="auth-page">
      <div className="auth-story">
        <div className="auth-story-image">
          <Image
            src="/img/7bb601c9c66122d29b476457d18f58e9.jpg"
            alt="A light linen dress from the NOOL sample collection"
            fill
            sizes="45vw"
          />
        </div>
        <div className="auth-story-copy">
          <h2>
            {admin ? (
              <>
                The care behind
                <br />
                <em>every order.</em>
              </>
            ) : (
              <>
                A little more
                <br />
                <em>you.</em>
              </>
            )}
          </h2>
          <p>
            {admin
              ? "One thoughtful place for the collection, the conversations, and the details."
              : "Your favourites, your conversations, and the pieces you come back to."}
          </p>
        </div>
      </div>
      <div className="auth-form-panel">
        <p className="eyebrow">
          {admin ? "NOOL team · Invitation only" : "Your corner of NOOL"}
        </p>
        <h1>
          {mfaRequired
            ? "One more check."
            : sent
              ? "Check your inbox."
              : admin
                ? "Welcome to the desk."
                : "Make yourself at home."}
        </h1>
        {loading || sessionLoading ? (
          <p className="loading-line" role="status">
            Just a moment…
          </p>
        ) : admin && config?.demo ? (
          <DemoStaffPicker onSignedIn={refreshSession} />
        ) : admin && session?.authenticated && !session.staff ? (
          <>
            <div className="notice warning">
              <Icon name="shield" size={21} />
              <p>
                This account hasn’t been invited to the NOOL team. Ask your
                account owner for access.
              </p>
            </div>
            <button
              className="button button-secondary"
              onClick={signOut}
              disabled={busy}
            >
              Use a different email
            </button>
            <Link href="/account" className="auth-small">
              Go to your customer account
            </Link>
          </>
        ) : mfaRequired ? (
          <>
            <p className="auth-intro">
              {session?.mfa.enrolled
                ? "Enter the current six-digit code from your authenticator app."
                : "Protect your team account with an authenticator app before opening the order desk."}
            </p>
            {!session?.mfa.enrolled && !enrollment && (
              <button
                className="button button-primary"
                onClick={enroll}
                disabled={busy}
              >
                {busy ? "Preparing…" : "Set up authenticator"}
              </button>
            )}
            {enrollment && (
              <>
                <p className="summary-note">
                  Scan this code with your authenticator app, then enter the
                  six-digit code it generates.
                </p>
                {qr && (
                  <img
                    className="mfa-qr"
                    src={qr}
                    alt="QR code for adding your NOOL account to an authenticator app"
                  />
                )}
                <button
                  className="text-link"
                  onClick={() => setShowKey(!showKey)}
                >
                  {showKey ? "Hide setup key" : "Use a setup key instead"}
                </button>
                {showKey && (
                  <code className="setup-key">{enrollment.secret}</code>
                )}
              </>
            )}
            {(session?.mfa.enrolled || enrollment) && (
              <form onSubmit={verifyMfa}>
                <div className="form-field" style={{ marginTop: 20 }}>
                  <label htmlFor="mfa-code">Authenticator code</label>
                  <input
                    id="mfa-code"
                    className="otp-input"
                    value={token}
                    onChange={(e) =>
                      setToken(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    minLength={6}
                    maxLength={6}
                    placeholder="000000"
                  />
                </div>
                <button
                  className="button button-primary button-full"
                  disabled={busy}
                >
                  {busy ? "Checking…" : "Verify & open the desk"}
                </button>
              </form>
            )}
            <button
              className="auth-small text-link"
              onClick={signOut}
              disabled={busy}
            >
              Sign out
            </button>
          </>
        ) : (
          <>
            <p className="auth-intro">
              {sent ? (
                <>
                  We sent a sign-in code to <strong>{email}</strong>. Enter it
                  below to continue.
                </>
              ) : admin ? (
                "Sign in with your invited email. Team access also requires an authenticator code."
              ) : (
                "We’ll email you a sign-in code. No password to remember. You can always shop as a guest."
              )}
            </p>
            {!allowed && (
              <div className="notice subtle">
                <Icon name="leaf" size={20} />
                <p>
                  {admin
                    ? "Team sign-in is being prepared. It will open when accounts are configured."
                    : "Accounts will open with our first collection. You can explore and save pieces on this device for now."}
                </p>
              </div>
            )}
            {sent ? (
              <form onSubmit={verify}>
                <div className="auth-switch">
                  <span>Use the latest code in your inbox.</span>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => {
                      setSent(false);
                      setToken("");
                      setError("");
                    }}
                  >
                    Change email
                  </button>
                </div>
                <div className="form-field">
                  <label htmlFor="login-code">Email sign-in code</label>
                  <input
                    id="login-code"
                    name="token"
                    className="otp-input"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    minLength={6}
                    maxLength={8}
                    value={token}
                    onChange={(e) =>
                      setToken(e.target.value.replace(/\D/g, "").slice(0, 8))
                    }
                    placeholder="000000"
                  />
                </div>
                <button
                  className="button button-primary button-full"
                  disabled={busy}
                >
                  {busy ? "Checking your code…" : "Continue securely"}
                </button>
                <p className="auth-small">
                  <button
                    type="button"
                    className="text-link"
                    disabled={busy || cooldown > 0}
                    onClick={() => void send()}
                  >
                    {cooldown > 0
                      ? `Resend in ${cooldown}s`
                      : "Send a new code"}
                  </button>
                </p>
              </form>
            ) : (
              <form onSubmit={send}>
                <div className="form-field">
                  <label htmlFor="login-email">Email address</label>
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={!allowed}
                    placeholder="you@example.com"
                  />
                </div>
                <button
                  className="button button-primary button-full"
                  disabled={busy || !allowed}
                >
                  {busy
                    ? "Sending your code…"
                    : admin
                      ? "Email me a sign-in code"
                      : "Continue with email"}
                </button>
              </form>
            )}
            {!admin && (
              <p className="auth-small">
                <Link href="/shop">Continue exploring</Link>
              </p>
            )}
            <p className="auth-small">
              Protected sign-in. Your email is never your password.
            </p>
          </>
        )}
        {error && (
          <p className="notice error" role="alert" style={{ marginTop: 20 }}>
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

function DemoStaffPicker({ onSignedIn }: { onSignedIn: () => Promise<unknown> }) {
  const [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  const roles = [
    ["owner", "Owner", "Everything: orders, products, stock and costs, team, settings"],
    ["operations", "Orders", "Quotes, confirmations, packing and delivery"],
    ["catalogue", "Catalogue", "Products, photos, sizes, stock counts and boutiques"],
  ] as const;
  async function signIn(role: string) {
    setBusy(role);
    setError("");
    try {
      await api("/api/demo/sign-in", { method: "POST", body: { role } });
      await onSignedIn();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy("");
    }
  }
  return (
    <>
      <p className="auth-intro">
        This is the demo workspace with practice data. Pick a role to look around. Real team members
        sign in with an emailed code and an authenticator app.
      </p>
      <div className="demo-roles">
        {roles.map(([role, label, help]) => (
          <button key={role} className="demo-role" onClick={() => void signIn(role)} disabled={!!busy}>
            <strong>{busy === role ? "Opening…" : label}</strong>
            <span>{help}</span>
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
    </>
  );
}

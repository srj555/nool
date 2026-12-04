"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  api,
  friendlyError,
  money,
  isRequestExpired,
  type RequestRecord,
} from "@/lib/client/api";
import type { RequestList } from "@/lib/contracts";
import { useShop } from "./shop-provider";
import { Icon } from "./icons";
import { AuthContent } from "./auth";
export function AccountContent() {
  const { session, sessionLoading, refreshSession, saved } = useShop(),
    [records, setRecords] = useState<RequestRecord[]>([]),
    [requestOwner, setRequestOwner] = useState(""),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [revision, setRevision] = useState(0);
  const requests = requestOwner === session?.user?.id ? records : [];
  useEffect(() => {
    setRecords([]);
    setRequestOwner("");
    if (!session?.authenticated || !session.user?.id) return;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    api<RequestList>("/api/requests", { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setRecords(data.requests);
          setRequestOwner(session.user!.id);
        }
      })
      .catch((e) => {
        if (e?.name !== "AbortError") setError(friendlyError(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [session?.authenticated, session?.user?.id, revision]);
  async function logout() {
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/logout", { method: "POST", body: {} });
      setRecords([]);
      setRequestOwner("");
      await refreshSession();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }
  if (sessionLoading)
    return (
      <div className="section loading-line" role="status">
        Opening your corner of NOOL…
      </div>
    );
  if (!session?.authenticated) return <AuthContent />;
  return (
    <div className="section account-page">
      <div className="account-top">
        <div>
          <p className="eyebrow">Your corner of NOOL</p>
          <h1>
            Good to have <em>you.</em>
          </h1>
          <p>{session.user?.email}</p>
        </div>
        <button
          onClick={logout}
          disabled={busy}
          className="button button-secondary"
        >
          <Icon name="logout" size={16} />
          {busy ? "Signing out…" : "Sign out"}
        </button>
      </div>
      <div className="account-grid">
        <section className="panel">
          <h2>Your requests</h2>
          {loading ? (
            <p className="loading-line" role="status">
              Loading your requests…
            </p>
          ) : error ? (
            <>
              <p className="notice error" role="alert">
                {error}
              </p>
              <button
                className="button button-secondary"
                onClick={() => setRevision((v) => v + 1)}
              >
                Try again
              </button>
            </>
          ) : requests.length ? (
            <div className="request-list">
              {requests.map((request) => (
                <Link
                  key={request.id}
                  href={`/request/${encodeURIComponent(request.id)}`}
                >
                  <div>
                    <h3>{request.reference}</h3>
                    <p>
                      {request.items.length}{" "}
                      {request.items.length === 1 ? "piece" : "pieces"} ·{" "}
                      {money(request.totalMinor ?? request.subtotalMinor)}
                    </p>
                  </div>
                  <span
                    className={`status-badge ${isRequestExpired(request) ? "expired" : request.status}`}
                  >
                    {isRequestExpired(request) ? "expired" : request.status}
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="empty-state" style={{ padding: "35px 10px" }}>
              <Icon name="bag" size={31} />
              <h2>Your story starts here.</h2>
              <p>Your submitted requests will be kept here.</p>
              <Link href="/shop" className="underlined-link">
                Explore the collection
              </Link>
            </div>
          )}
        </section>
        <aside className="account-side">
          <div className="panel">
            <Icon name="heart" size={24} />
            <h2 style={{ marginTop: 18 }}>Your saved pieces</h2>
            <p>
              {saved.length
                ? `${saved.length} ${saved.length === 1 ? "piece" : "pieces"} kept close on this device.`
                : "Keep the pieces you love close while you decide."}
            </p>
            <Link className="underlined-link" href="/shop?saved=true">
              View saved pieces
            </Link>
          </div>
          {session.staff?.canAccess && (
            <div className="panel" style={{ marginTop: 20 }}>
              <h2>The order desk</h2>
              <p>You have access to the NOOL team workspace.</p>
              <Link href="/admin" className="underlined-link">
                Open the desk
              </Link>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

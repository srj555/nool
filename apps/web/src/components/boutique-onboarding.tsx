"use client";
import { useRef, useState, type FormEvent } from "react";
import { api, friendlyError } from "@/lib/client/api";
import { useShop } from "./shop-provider";
import { Icon } from "./icons";
export function BoutiqueOnboarding({
  owner,
  onSaved,
}: {
  owner: boolean;
  onSaved: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    details = useRef<HTMLDetailsElement>(null),
    { announce } = useShop();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const element = event.currentTarget,
      form = new FormData(element);
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/boutiques", {
        method: "POST",
        body: {
          name: String(form.get("name") || "").trim(),
          slug: String(form.get("slug") || "").trim(),
          town: String(form.get("town") || "").trim(),
          description: String(form.get("description") || "").trim(),
          agreementConfirmed: owner && form.get("agreement") === "on",
        },
      });
      element.reset();
      if (details.current) details.current.open = false;
      announce("Boutique saved. Add its verified pieces as drafts.");
      await onSaved();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <details ref={details} className="panel onboarding-panel">
      <summary>
        <span>
          <Icon name="boutique" size={20} />
          Onboard a boutique
        </span>
        <Icon name="plus" size={19} />
      </summary>
      <form onSubmit={submit}>
        <p className="summary-note">
          Use verified partner details. Example profiles never become real
          partners automatically.
        </p>
        <div className="form-row">
          <div className="form-field">
            <label htmlFor="boutique-name">Boutique name</label>
            <input id="boutique-name" name="name" required maxLength={120} />
          </div>
          <div className="form-field">
            <label htmlFor="boutique-slug">Page address</label>
            <input
              id="boutique-slug"
              name="slug"
              required
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              maxLength={100}
              placeholder="boutique-name"
            />
          </div>
        </div>
        <div className="form-field">
          <label htmlFor="boutique-town">Town in Kerala</label>
          <input
            id="boutique-town"
            name="town"
            required
            maxLength={100}
            placeholder="Kochi"
          />
        </div>
        <div className="form-field">
          <label htmlFor="boutique-description">About the boutique</label>
          <textarea
            id="boutique-description"
            name="description"
            required
            maxLength={1500}
          />
        </div>
        {owner ? (
          <label className="checkbox-field">
            <input type="checkbox" name="agreement" />
            <span>
              I have verified the boutique’s agreement and permissions. Activate
              this partner.
            </span>
          </label>
        ) : (
          <div className="notice subtle">
            This boutique will remain inactive until the owner verifies its
            agreement and activates it.
          </div>
        )}
        {error && (
          <p className="notice error" role="alert">
            {error}
          </p>
        )}
        <button className="button button-primary" disabled={busy}>
          {busy ? "Saving boutique…" : "Save boutique"}
        </button>
      </form>
    </details>
  );
}

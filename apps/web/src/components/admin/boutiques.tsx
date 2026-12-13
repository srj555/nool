"use client";
import { useState, type FormEvent } from "react";
import type { Boutique } from "@/lib/contracts";
import { Empty, Sheet, slugify } from "./ui";
import type { WorkspaceProps } from "./workspace";

export function Boutiques({ dashboard, role, mutate, busy }: WorkspaceProps) {
  const [editing, setEditing] = useState<string | "new" | "">("");
  const boutiques = dashboard.boutiques.filter((b) => !b.isExample);
  const current = boutiques.find((b) => b.id === editing);
  return (
    <div className="ws-stack">
      <div className="ws-toolbar">
        <p className="ws-muted">
          A boutique’s pieces can go live only after the owner confirms its seller agreement and opens it.
        </p>
        <button className="ws-button primary" onClick={() => setEditing("new")}>
          Add a boutique
        </button>
      </div>
      {!boutiques.length ? (
        <Empty title="No boutiques yet.">Add the first Kerala studio you work with.</Empty>
      ) : (
        <ul className="ws-list">
          {boutiques.map((b) => (
            <li key={b.id}>
              <button className="ws-row" onClick={() => setEditing(b.id)}>
                <span>
                  <strong>{b.name}</strong>
                  <small>
                    {b.town}
                    {b.contactName ? ` · ${b.contactName}` : ""} · {b.publishedCount ?? 0} live of {b.productCount ?? 0} products
                  </small>
                </span>
                <span className={`ws-pill ${b.active ? "published" : "draft"}`}>
                  {b.active ? "Open" : b.sellerAgreementConfirmed ? "Agreement signed" : "Not open"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <BoutiqueSheet
          boutique={current ?? null}
          owner={role === "owner"}
          busy={busy}
          mutate={mutate}
          onClose={() => setEditing("")}
        />
      )}
    </div>
  );
}

function BoutiqueSheet({
  boutique,
  owner,
  busy,
  mutate,
  onClose,
}: {
  boutique: Boutique | null;
  owner: boolean;
  busy: boolean;
  mutate: WorkspaceProps["mutate"];
  onClose: () => void;
}) {
  const [agreement, setAgreement] = useState(boutique?.sellerAgreementConfirmed ?? false),
    [active, setActive] = useState(boutique?.active ?? false),
    [name, setName] = useState(boutique?.name ?? "");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const fields = {
      name: name.trim(),
      town: String(form.get("town") || "").trim(),
      description: String(form.get("description") || "").trim(),
    };
    const result = boutique
      ? await mutate(
          `/api/admin/boutiques/${boutique.id}`,
          {
            ...fields,
            contactName: String(form.get("contactName") || "").trim(),
            ...(owner ? { sellerAgreementConfirmed: agreement, active: agreement && active } : {}),
          },
          "Boutique saved.",
          "PATCH",
        )
      : await mutate(
          "/api/admin/boutiques",
          { ...fields, slug: slugify(fields.name), agreementConfirmed: owner && agreement },
          owner && agreement ? "Boutique added and open." : "Boutique added. The owner opens it after the agreement.",
        );
    if (result) onClose();
  }
  return (
    <Sheet title={boutique ? boutique.name : "Add a boutique"} eyebrow="Boutique" onClose={onClose}>
      <form className="ws-form" onSubmit={submit}>
        <label>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={150} />
        </label>
        <label>
          Town in Kerala
          <input name="town" defaultValue={boutique?.town} required maxLength={100} placeholder="Kochi" />
        </label>
        <label>
          About the studio (shown to customers)
          <textarea name="description" rows={4} defaultValue={boutique?.description} required maxLength={1500} />
        </label>
        {boutique && (
          <label>
            Contact person (team only)
            <input name="contactName" defaultValue={boutique.contactName ?? ""} maxLength={150} />
          </label>
        )}
        {owner ? (
          <fieldset className="ws-fieldset">
            <legend>Selling on NOOL</legend>
            <label className="ws-check">
              <input
                type="checkbox"
                checked={agreement}
                onChange={(e) => {
                  setAgreement(e.target.checked);
                  if (!e.target.checked) setActive(false);
                }}
              />
              We have a signed seller agreement with this boutique
            </label>
            {boutique && (
              <label className="ws-check">
                <input type="checkbox" checked={active} disabled={!agreement} onChange={(e) => setActive(e.target.checked)} />
                Open: its live products show in the shop
              </label>
            )}
            {!boutique && agreement && <p className="ws-muted">It opens as soon as you save.</p>}
          </fieldset>
        ) : (
          <p className="ws-muted">Only the owner confirms seller agreements and opens boutiques.</p>
        )}
        <button className="ws-button primary" disabled={busy}>
          {boutique ? "Save boutique" : "Add boutique"}
        </button>
      </form>
    </Sheet>
  );
}

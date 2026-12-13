"use client";
import { useState, type FormEvent } from "react";
import { money } from "@/lib/client/api";
import type { CommerceSettings } from "@/lib/contracts";
import { fromFils, toFils } from "./ui";
import type { WorkspaceProps } from "./workspace";

export function Settings({
  settings,
  mutate,
  busy,
  demo,
  onSaved,
}: WorkspaceProps & { onSaved: (settings: CommerceSettings) => void }) {
  const [open, setOpen] = useState(settings?.orderingEnabled ?? false);
  if (!settings) return <p className="ws-loading">Loading settings…</p>;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const number = String(form.get("whatsapp") || "").replace(/[\s+-]/g, "");
    const result = await mutate<CommerceSettings>(
      "/api/admin/settings",
      {
        orderingEnabled: open,
        whatsappNumber: number || null,
        defaultDeliveryMinor: toFils(form.get("delivery")),
        freeDeliveryThresholdMinor: toFils(form.get("free")),
        supportEmail: String(form.get("support") || "").trim() || null,
      },
      "Settings saved.",
      "PATCH",
    );
    if (result) onSaved(result);
  }
  return (
    <form className="ws-form ws-card" onSubmit={submit}>
      <fieldset className="ws-fieldset">
        <legend>Ordering</legend>
        <label className="ws-check">
          <input type="checkbox" checked={open} onChange={(e) => setOpen(e.target.checked)} />
          Customers can send requests
        </label>
        <p className="ws-muted">
          Turn this off to pause new requests, for example during a stock delivery. Customers can still browse and
          keep their bag.
        </p>
      </fieldset>
      <label>
        Business WhatsApp number
        <input
          name="whatsapp"
          inputMode="tel"
          defaultValue={settings.whatsappNumber ?? ""}
          placeholder="9715XXXXXXXX"
          pattern="\+?[1-9][0-9 -]{7,18}"
        />
        <small>
          Country code first, no leading zero. Requests open a chat with this number. It must also match the
          server’s NOOL_WHATSAPP_NUMBER setting, or ordering stays paused as a safety check.
          {demo ? " The demo uses a placeholder number." : ""}
        </small>
      </label>
      <div className="ws-inline">
        <label>
          Usual delivery charge (AED)
          <input name="delivery" inputMode="decimal" defaultValue={fromFils(settings.defaultDeliveryMinor)} required pattern="\d+(\.\d{1,2})?" />
          <small>Suggested on each quote. You can change it per order.</small>
        </label>
        <label>
          Free delivery over (AED)
          <input name="free" inputMode="decimal" defaultValue={fromFils(settings.freeDeliveryThresholdMinor)} required pattern="\d+(\.\d{1,2})?" />
          <small>0 means no free delivery. Now {money(settings.freeDeliveryThresholdMinor)}.</small>
        </label>
      </div>
      <label>
        Customer support email
        <input name="support" type="email" defaultValue={settings.supportEmail ?? ""} maxLength={254} />
      </label>
      <button className="ws-button primary" disabled={busy}>
        Save settings
      </button>
    </form>
  );
}

"use client";
import { useState, type FormEvent } from "react";
import type { StaffMember, StaffRole } from "@/lib/contracts";
import { ROLE_HELP, ROLE_LABEL, useResource } from "./ui";
import type { WorkspaceProps } from "./workspace";

export function Team({ mutate, busy, demo }: WorkspaceProps) {
  const staff = useResource<StaffMember[]>("/api/admin/staff");
  const [role, setRole] = useState<StaffRole>("operations");
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const result = await mutate<StaffMember[]>(
      "/api/admin/staff",
      { email: String(new FormData(element).get("email") || "").trim(), role },
      "Added to the team. They sign in at /admin with their email.",
    );
    if (result) {
      staff.setData(result);
      element.reset();
    }
  }
  async function update(member: StaffMember, change: Partial<Pick<StaffMember, "role" | "active">>, message: string) {
    const result = await mutate<StaffMember[]>(
      `/api/admin/staff/${member.userId}`,
      { role: change.role ?? member.role, active: change.active ?? member.active },
      message,
      "PATCH",
    );
    if (result) staff.setData(result);
  }
  return (
    <div className="ws-stack">
      <section className="ws-card">
        <h3>Who can open the workspace</h3>
        {!staff.data ? (
          <p className="ws-muted">{staff.error || "Loading…"}</p>
        ) : (
          <ul className="ws-variants">
            {staff.data.map((m) => (
              <li key={m.userId} className={m.active ? "" : "off"}>
                <span>
                  <strong>
                    {m.email}
                    {m.isYou ? " (you)" : ""}
                  </strong>
                  <small>{m.active ? ROLE_HELP[m.role] : "Access removed"}</small>
                </span>
                {m.isYou ? (
                  <span>{ROLE_LABEL[m.role]}</span>
                ) : (
                  <select
                    aria-label={`Role for ${m.email}`}
                    value={m.role}
                    disabled={busy || !m.active}
                    onChange={(e) => void update(m, { role: e.target.value as StaffRole }, "Role changed.")}
                  >
                    {(Object.keys(ROLE_LABEL) as StaffRole[]).map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABEL[r]}
                      </option>
                    ))}
                  </select>
                )}
                {!m.isYou && (
                  <button
                    className={`ws-link${m.active ? " danger" : ""}`}
                    disabled={busy}
                    onClick={() =>
                      void update(m, { active: !m.active }, m.active ? "Access removed. They’re signed out." : "Access restored.")
                    }
                  >
                    {m.active ? "Remove access" : "Restore"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="ws-card">
        <h3>Add someone</h3>
        <p className="ws-muted">
          Ask them to sign in once at /admin/login with their email first, then add them here.
          {demo ? " In the demo, try aisha@demo.nool." : ""}
        </p>
        <form className="ws-form" onSubmit={add}>
          <label>
            Their email
            <input name="email" type="email" required maxLength={254} />
          </label>
          <fieldset className="ws-fieldset">
            <legend>What they can do</legend>
            {(Object.keys(ROLE_LABEL) as StaffRole[]).map((r) => (
              <label key={r} className="ws-check">
                <input type="radio" name="role" checked={role === r} onChange={() => setRole(r)} />
                <span>
                  <strong>{ROLE_LABEL[r]}</strong>: {ROLE_HELP[r]}
                </span>
              </label>
            ))}
          </fieldset>
          <button className="ws-button primary" disabled={busy}>
            Add to the team
          </button>
        </form>
        <p className="ws-muted">Everyone signs in with an emailed code and an authenticator app.</p>
      </section>
    </div>
  );
}

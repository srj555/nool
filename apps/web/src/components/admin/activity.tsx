"use client";
import { dubaiDate } from "@/lib/client/api";
import type { ActivityEvent } from "@/lib/contracts";
import { Empty, STATUS_LABEL, useResource } from "./ui";
import type { WorkspaceProps } from "./workspace";

const LABELS: Record<string, string> = {
  "product.created": "Product created",
  "product.updated": "Product saved",
  "variant.created": "Size added",
  "variant.updated": "Size edited",
  "variant.adjusted": "Stock count changed",
  "variant.cost_updated": "Cost updated",
  "boutique.created": "Boutique added",
  "boutique.updated": "Boutique saved",
  "staff.added": "Team member added",
  "staff.updated": "Team access changed",
  "settings.updated": "Settings changed",
  "request.quoted": "Quote saved",
};
function label(event: ActivityEvent) {
  if (LABELS[event.action]) return LABELS[event.action];
  const status = event.action.replace(/^request\./, "") as keyof typeof STATUS_LABEL;
  return STATUS_LABEL[status] ? `Order: ${STATUS_LABEL[status]}` : event.action;
}
function detail(event: ActivityEvent) {
  const d = event.details || {};
  if (event.action === "variant.adjusted" && typeof d.oldStock === "number")
    return `${d.oldStock} → ${d.stock}${typeof d.reason === "string" ? `, ${d.reason}` : ""}`;
  if (typeof d.status === "string") return d.status;
  if (typeof d.note === "string" && d.note) return d.note;
  if (typeof d.reason === "string") return d.reason;
  return "";
}

export function Activity({ go }: WorkspaceProps) {
  const activity = useResource<ActivityEvent[]>("/api/admin/activity");
  if (!activity.data) return <p className="ws-loading">{activity.error || "Loading…"}</p>;
  if (!activity.data.length) return <Empty title="No activity yet." />;
  return (
    <ol className="ws-timeline ws-card">
      {activity.data.map((event) => (
        <li key={event.id}>
          <strong>
            {label(event)}
            {detail(event) ? <span className="ws-muted"> · {detail(event)}</span> : null}
          </strong>
          <small>
            {dubaiDate(event.createdAt)}
            {event.actorEmail ? ` · ${event.actorEmail}` : ""}
            {event.action.startsWith("request.") && event.entityId && (
              <>
                {" · "}
                <button className="ws-link" onClick={() => go("orders", event.entityId!)}>
                  Open order
                </button>
              </>
            )}
          </small>
        </li>
      ))}
    </ol>
  );
}

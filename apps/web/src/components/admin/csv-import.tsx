"use client";
import { useMemo, useState } from "react";
import { api, friendlyError, money } from "@/lib/client/api";
import type { ProductDraftInput } from "@/lib/contracts";
import { slugify, toFils } from "./ui";
import type { WorkspaceProps } from "./workspace";

export const CSV_TEMPLATE = `name,boutique,category,description,size,colour,price_aed,quantity,sku,material,care,made_to_order_days
Kasavu midi dress,Maya Studio,Dresses,Handwoven kasavu cotton with a gold border,S,Off-white,249,2,MAYA-KMD-S,Kasavu cotton,Gentle hand wash,
Kasavu midi dress,Maya Studio,Dresses,Handwoven kasavu cotton with a gold border,M,Off-white,249,3,MAYA-KMD-M,Kasavu cotton,Gentle hand wash,
Kasavu midi dress,Maya Studio,Dresses,Handwoven kasavu cotton with a gold border,L,Off-white,249,0,MAYA-KMD-L,Kasavu cotton,Gentle hand wash,10-21`;

/** Small RFC 4180 parser: quoted fields, escaped quotes, commas and newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [],
    field = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  row.push(field);
  if (row.some((cell) => cell.trim())) rows.push(row);
  return rows;
}

type Draft = { input: ProductDraftInput; boutiqueName: string; problems: string[] };

export function buildDrafts(text: string, boutiques: { id: string; name: string; slug: string }[]): { drafts: Draft[]; error: string } {
  const rows = parseCsv(text.trim());
  if (rows.length < 2) return { drafts: [], error: "Paste a header row and at least one product row." };
  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  const col = (row: string[], ...names: string[]) => {
    for (const name of names) {
      const index = header.indexOf(name);
      if (index >= 0) return (row[index] ?? "").trim();
    }
    return "";
  };
  for (const required of ["name", "boutique", "size"])
    if (!header.includes(required)) return { drafts: [], error: `The header needs a “${required}” column.` };
  const byName = new Map<string, Draft>();
  rows.slice(1).forEach((row, index) => {
    const line = index + 2;
    const name = col(row, "name");
    const boutiqueText = col(row, "boutique").toLowerCase();
    const boutique = boutiques.find((b) => b.name.toLowerCase() === boutiqueText || b.slug === boutiqueText);
    const key = `${boutiqueText}::${name.toLowerCase()}`;
    let draft = byName.get(key);
    if (!draft) {
      draft = {
        boutiqueName: boutique?.name ?? col(row, "boutique"),
        problems: [],
        input: {
          boutiqueId: boutique?.id ?? "",
          slug: col(row, "slug") || slugify(`${name} ${boutique?.slug ?? ""}`),
          name,
          category: col(row, "category"),
          description: col(row, "description"),
          material: col(row, "material", "fabric"),
          care: col(row, "care"),
          variants: [],
        },
      };
      if (!name) draft.problems.push(`Row ${line}: missing name`);
      if (!boutique) draft.problems.push(`Row ${line}: boutique “${col(row, "boutique")}” isn’t in Boutiques yet`);
      if (!draft.input.category) draft.problems.push(`Row ${line}: missing category`);
      if (!draft.input.description) draft.problems.push(`Row ${line}: missing description`);
      byName.set(key, draft);
    }
    const price = toFils(col(row, "price_aed", "price"));
    const quantity = Number(col(row, "quantity", "qty") || 0);
    const days = col(row, "made_to_order_days").match(/^(\d{1,3})\s*-\s*(\d{1,3})$/);
    const size = col(row, "size");
    if (!size) draft.problems.push(`Row ${line}: missing size`);
    if (!Number.isFinite(price) || price < 1) draft.problems.push(`Row ${line}: price should be a number like 249`);
    if (!Number.isInteger(quantity) || quantity < 0) draft.problems.push(`Row ${line}: quantity should be a whole number`);
    if (col(row, "made_to_order_days") && !days) draft.problems.push(`Row ${line}: made-to-order days should look like 10-21`);
    draft.input.variants.push({
      sku: col(row, "sku") || `${draft.input.slug.slice(0, 24).toUpperCase()}-${size.toUpperCase()}`,
      size,
      color: col(row, "colour", "color") || "As pictured",
      priceMinor: price,
      quantity: days ? 0 : quantity,
      fulfilmentMode: days ? "made_to_order" : "dubai_stock",
      leadTimeMinDays: days ? Number(days[1]) : null,
      leadTimeMaxDays: days ? Number(days[2]) : null,
    });
  });
  return { drafts: [...byName.values()], error: "" };
}

export function CsvImport({ dashboard, reload, onDone }: WorkspaceProps & { onDone: () => void }) {
  const [text, setText] = useState(""),
    [running, setRunning] = useState(false),
    [results, setResults] = useState<{ name: string; ok: boolean; message: string }[]>([]);
  const boutiques = dashboard.boutiques.filter((b) => !b.isExample);
  const { drafts, error } = useMemo(() => (text.trim() ? buildDrafts(text, boutiques) : { drafts: [], error: "" }), [text, boutiques]);
  const problems = drafts.flatMap((d) => d.problems);
  async function run() {
    setRunning(true);
    const done: typeof results = [];
    for (const draft of drafts) {
      try {
        await api("/api/admin/products", { method: "POST", body: draft.input });
        done.push({ name: draft.input.name, ok: true, message: "Draft created" });
      } catch (e) {
        done.push({ name: draft.input.name, ok: false, message: friendlyError(e) });
      }
      setResults([...done]);
    }
    setRunning(false);
    await reload();
  }
  if (results.length)
    return (
      <div className="ws-form">
        <ul className="ws-checklist">
          {results.map((r) => (
            <li key={r.name} data-ok={r.ok}>
              {r.name}: {r.message}
            </li>
          ))}
        </ul>
        {!running && (
          <>
            <p className="ws-muted">Imported products are drafts. Add photographs, then publish each one.</p>
            <button className="ws-button primary" onClick={onDone}>
              Done
            </button>
          </>
        )}
      </div>
    );
  return (
    <div className="ws-form">
      <p className="ws-muted">
        One row per size. Rows with the same name and boutique become one product. Leave quantity at 0 for
        sizes not yet in Dubai. Fill made_to_order_days (like 10-21) for sizes stitched on order.
      </p>
      <div className="ws-actions">
        <label className="ws-upload">
          Choose a .csv file
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file && file.size < 500000) setText(await file.text());
            }}
          />
        </label>
        <button
          className="ws-link"
          onClick={() => {
            const url = URL.createObjectURL(new Blob([CSV_TEMPLATE], { type: "text/csv" }));
            const a = Object.assign(document.createElement("a"), { href: url, download: "nool-products-template.csv" });
            a.click();
            URL.revokeObjectURL(url);
          }}
        >
          Download the template
        </button>
      </div>
      <label>
        Or paste from your spreadsheet
        <textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={CSV_TEMPLATE.split("\n").slice(0, 2).join("\n")} className="ws-mono" />
      </label>
      {error && <p className="ws-alert">{error}</p>}
      {drafts.length > 0 && (
        <>
          <table className="ws-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Boutique</th>
                <th>Sizes</th>
                <th>From</th>
              </tr>
            </thead>
            <tbody>
              {drafts.map((d) => (
                <tr key={`${d.boutiqueName}${d.input.name}`}>
                  <td>{d.input.name || "(no name)"}</td>
                  <td>{d.boutiqueName}</td>
                  <td>
                    {d.input.variants.map((v) => `${v.size}${v.fulfilmentMode === "made_to_order" ? "*" : `:${v.quantity}`}`).join(" ")}
                  </td>
                  <td>{Number.isFinite(d.input.variants[0]?.priceMinor) ? money(Math.min(...d.input.variants.map((v) => v.priceMinor))) : "?"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="ws-muted">Sizes show the count in Dubai; * means made to order.</p>
          {problems.length > 0 ? (
            <ul className="ws-checklist">
              {problems.slice(0, 12).map((p) => (
                <li key={p} data-ok={false}>
                  {p}
                </li>
              ))}
            </ul>
          ) : (
            <button className="ws-button primary" onClick={() => void run()} disabled={running}>
              Create {drafts.length} draft{drafts.length === 1 ? "" : "s"}
            </button>
          )}
        </>
      )}
    </div>
  );
}

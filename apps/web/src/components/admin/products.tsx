"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { money } from "@/lib/client/api";
import type { Product, ProductDraftInput, ProductImage, Variant } from "@/lib/contracts";
import { Chips, Empty, Search, Sheet, fromFils, slugify, toFils } from "./ui";
import type { WorkspaceProps } from "./workspace";
import { CsvImport } from "./csv-import";

type Filter = "published" | "draft" | "archived" | "all";
const CATEGORIES = ["Dresses", "Co-ords", "Tops", "Kurtas", "Sarees", "Sets", "Bottoms", "Accessories"];

export function Products(props: WorkspaceProps) {
  const { dashboard, focus } = props;
  const [filter, setFilter] = useState<Filter>("all"),
    [query, setQuery] = useState(""),
    [editing, setEditing] = useState<string | "new" | "">(""),
    [importing, setImporting] = useState(false);
  useEffect(() => {
    if (focus === "draft") setFilter("draft");
  }, [focus]);
  const needle = query.trim().toLowerCase();
  const rows = dashboard.products.filter(
    (p) =>
      (filter === "all" || p.status === filter) &&
      (!needle || `${p.name} ${p.boutiqueName} ${p.category} ${p.variants.map((v) => v.sku).join(" ")}`.toLowerCase().includes(needle)),
  );
  const count = (status: Filter) =>
    status === "all" ? dashboard.products.length : dashboard.products.filter((p) => p.status === status).length;
  const product = dashboard.products.find((p) => p.id === editing);
  return (
    <div className="ws-stack">
      <div className="ws-toolbar">
        <Search value={query} onChange={setQuery} placeholder="Search name, boutique or SKU" />
        <button className="ws-button ghost" onClick={() => setImporting(true)}>
          Import CSV
        </button>
        <button className="ws-button primary" onClick={() => setEditing("new")}>
          New product
        </button>
      </div>
      <Chips<Filter>
        label="Filter products"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "All", count: count("all") },
          { value: "published", label: "Live", count: count("published") },
          { value: "draft", label: "Draft", count: count("draft") },
          { value: "archived", label: "Archived", count: count("archived") },
        ]}
      />
      {!rows.length ? (
        <Empty title="No products match.">Add a product, or import a spreadsheet of drafts.</Empty>
      ) : (
        <ul className="ws-grid">
          {rows.map((p) => {
            const active = p.variants.filter((v) => v.active !== false);
            const units = active.reduce((n, v) => n + (v.fulfilmentMode === "dubai_stock" ? v.stockOnHand ?? 0 : 0), 0);
            return (
              <li key={p.id}>
                <button className="ws-product" onClick={() => setEditing(p.id)}>
                  {p.images[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.images[0].url} alt="" loading="lazy" />
                  ) : (
                    <span className="ws-no-photo">No photo</span>
                  )}
                  <span className="ws-product-text">
                    <strong>{p.name}</strong>
                    <small>{p.boutiqueName}</small>
                    <small>
                      {active.length
                        ? `${money(Math.min(...active.map((v) => v.priceMinor)))} · ${active.length} size${active.length === 1 ? "" : "s"} · ${
                            active.every((v) => v.fulfilmentMode === "made_to_order") ? "made to order" : `${units} in Dubai`
                          }`
                        : "No sizes yet"}
                    </small>
                  </span>
                  <span className={`ws-pill ${p.status}`}>{p.status === "published" ? "Live" : p.status === "draft" ? "Draft" : "Archived"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {editing === "new" && <ProductSheet {...props} product={null} onClose={() => setEditing("")} onCreated={(id) => setEditing(id)} />}
      {product && <ProductSheet {...props} product={product} onClose={() => setEditing("")} onCreated={() => undefined} />}
      {importing && (
        <Sheet title="Import products from a spreadsheet" onClose={() => setImporting(false)} wide>
          <CsvImport {...props} onDone={() => setImporting(false)} />
        </Sheet>
      )}
    </div>
  );
}

function photoLibrary(products: Product[]) {
  const seen = new Map<string, ProductImage>();
  for (const p of products) for (const image of p.images) if (!seen.has(image.url)) seen.set(image.url, image);
  return [...seen.values()];
}

function ProductSheet({
  product,
  dashboard,
  mutate,
  busy,
  demo,
  role,
  onClose,
  onCreated,
}: WorkspaceProps & { product: Product | null; onClose: () => void; onCreated: (id: string) => void }) {
  const boutiques = dashboard.boutiques.filter((b) => !b.isExample);
  const [name, setName] = useState(product?.name ?? ""),
    [slug, setSlug] = useState(product?.slug ?? ""),
    [slugTouched, setSlugTouched] = useState(!!product),
    [images, setImages] = useState<ProductImage[]>(product?.images ?? []),
    [permission, setPermission] = useState(product?.photographyPermissionConfirmed ?? false),
    [uploading, setUploading] = useState(false),
    [uploadError, setUploadError] = useState(""),
    [picker, setPicker] = useState(false);
  const library = useMemo(() => photoLibrary(dashboard.products), [dashboard.products]);
  const ready = {
    photos: !!product?.images.length,
    permission: !!product?.photographyPermissionConfirmed,
    boutique: !!boutiques.find((b) => b.id === product?.boutiqueId)?.active,
    sizes: !!product?.variants.some((v) => v.active !== false),
  };
  async function upload(file: File) {
    setUploading(true);
    setUploadError("");
    try {
      const response = await fetch("/api/admin/media", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": file.type },
        body: file,
      });
      const json = (await response.json()) as { data: { url: string } | null; error: { message: string } | null };
      if (!response.ok || !json.data) throw new Error(json.error?.message || "Upload failed.");
      setImages((list) => [...list, { url: json.data!.url, alt: name || "Product photograph" }].slice(0, 8));
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }
  function details(form: FormData) {
    return {
      name: name.trim(),
      slug: slug.trim(),
      boutiqueId: String(form.get("boutiqueId") || ""),
      category: String(form.get("category") || "").trim(),
      description: String(form.get("description") || "").trim(),
      material: String(form.get("material") || "").trim(),
      care: String(form.get("care") || "").trim(),
      images: images.map((image) => ({ url: image.url, alt: image.alt.trim() || name.trim() })),
      photographyPermissionConfirmed: permission,
    };
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (!product) {
      const body: ProductDraftInput = {
        ...details(form),
        variants: [
          {
            sku: String(form.get("sku") || "").trim(),
            size: String(form.get("size") || "").trim(),
            color: String(form.get("color") || "").trim(),
            priceMinor: toFils(form.get("price")),
            quantity: Number(form.get("quantity") || 0),
            fulfilmentMode: "dubai_stock",
          },
        ],
      };
      const created = await mutate<Product>("/api/admin/products", body, "Draft saved. Add the other sizes, then publish.");
      if (created) onCreated(created.id);
      return;
    }
    const { boutiqueId: _ignored, ...changes } = details(form);
    void _ignored;
    await mutate(`/api/admin/products/${product.id}`, changes, "Product saved.", "PATCH");
  }
  const setStatus = (status: "published" | "draft" | "archived", message: string) =>
    product && mutate(`/api/admin/products/${product.id}`, { status }, message, "PATCH");
  return (
    <Sheet
      title={product ? product.name : "New product"}
      eyebrow={product ? (product.status === "published" ? "Live in the shop" : product.status === "draft" ? "Draft" : "Archived") : "Draft"}
      onClose={onClose}
      wide
    >
      <form className="ws-form ws-columns" onSubmit={save}>
        <div>
          <label>
            Name
            <input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!slugTouched) setSlug(slugify(e.target.value));
              }}
              required
              maxLength={150}
            />
          </label>
          <label>
            Web address
            <span className="ws-prefix">
              <span>/product/</span>
              <input
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(slugify(e.target.value));
                }}
                required
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
              />
            </span>
          </label>
          <label>
            Boutique
            <select name="boutiqueId" defaultValue={product?.boutiqueId ?? boutiques[0]?.id} disabled={!!product} required>
              {boutiques.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                  {b.active ? "" : " (not open yet)"}
                </option>
              ))}
            </select>
          </label>
          <label>
            Category
            <input name="category" list="ws-categories" defaultValue={product?.category ?? ""} required maxLength={80} />
            <datalist id="ws-categories">
              {CATEGORIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <label>
            Description
            <textarea name="description" rows={4} defaultValue={product?.description ?? ""} required maxLength={3000} />
          </label>
          <label>
            Fabric
            <input name="material" defaultValue={product?.material ?? ""} maxLength={200} placeholder="For example: handloom cotton" />
          </label>
          <label>
            Care
            <input name="care" defaultValue={product?.care ?? ""} maxLength={1000} placeholder="For example: gentle hand wash" />
          </label>
        </div>
        <div>
          <fieldset className="ws-fieldset">
            <legend>Photographs</legend>
            <div className="ws-photos">
              {images.map((image, index) => (
                <figure key={image.url}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image.url} alt={image.alt} />
                  <figcaption>
                    {index === 0 && <span>Cover</span>}
                    {index > 0 && (
                      <button type="button" onClick={() => setImages((list) => [list[index], ...list.filter((_, i) => i !== index)])}>
                        Make cover
                      </button>
                    )}
                    <button type="button" onClick={() => setImages((list) => list.filter((_, i) => i !== index))}>
                      Remove
                    </button>
                  </figcaption>
                </figure>
              ))}
            </div>
            {images.length < 8 &&
              (demo ? (
                <button type="button" className="ws-button ghost" onClick={() => setPicker(!picker)}>
                  {picker ? "Close photos" : "Add a photograph"}
                </button>
              ) : (
                <label className="ws-upload">
                  {uploading ? "Uploading…" : "Upload a photograph (JPEG, PNG or WebP, under 4 MB)"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploading}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) void upload(file);
                    }}
                  />
                </label>
              ))}
            {demo && picker && (
              <div className="ws-photo-picker">
                <p className="ws-muted">The demo has no photo storage, so pick from the photographs already in the shop.</p>
                {library
                  .filter((image) => !images.some((i) => i.url === image.url))
                  .map((image) => (
                    <button
                      type="button"
                      key={image.url}
                      onClick={() => setImages((list) => [...list, { url: image.url, alt: name || image.alt }].slice(0, 8))}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={image.url} alt={image.alt} loading="lazy" />
                    </button>
                  ))}
              </div>
            )}
            {uploadError && <p className="ws-alert">{uploadError}</p>}
            <label className="ws-check">
              <input type="checkbox" checked={permission} onChange={(e) => setPermission(e.target.checked)} />
              The boutique and anyone pictured agreed to these photographs being used in the shop
            </label>
          </fieldset>
          {!product && (
            <fieldset className="ws-fieldset">
              <legend>First size</legend>
              <p className="ws-muted">Add the other sizes after saving.</p>
              <div className="ws-inline">
                <label>
                  Size
                  <input name="size" required maxLength={30} placeholder="M" />
                </label>
                <label>
                  Colour
                  <input name="color" required maxLength={80} placeholder="Indigo" />
                </label>
              </div>
              <div className="ws-inline">
                <label>
                  Price (AED)
                  <input name="price" inputMode="decimal" required pattern="\d+(\.\d{1,2})?" />
                </label>
                <label>
                  In Dubai now
                  <input name="quantity" type="number" min={0} max={100000} defaultValue={0} required />
                </label>
              </div>
              <label>
                SKU
                <input name="sku" required minLength={2} maxLength={80} defaultValue={slug ? `${slug.slice(0, 20).toUpperCase()}-M` : ""} key={slug} />
              </label>
            </fieldset>
          )}
          <button className="ws-button primary wide" disabled={busy}>
            {product ? "Save changes" : "Save as draft"}
          </button>
        </div>
      </form>
      {product && (
        <>
          <VariantEditor product={product} mutate={mutate} busy={busy} />
          <section className="ws-card">
            <h3>In the shop</h3>
            {product.status !== "published" ? (
              <>
                <ul className="ws-checklist">
                  <li data-ok={ready.photos}>At least one photograph, saved</li>
                  <li data-ok={ready.permission}>Photograph permission confirmed, saved</li>
                  <li data-ok={ready.boutique}>Boutique is open{role !== "owner" && !ready.boutique ? " (the owner opens boutiques)" : ""}</li>
                  <li data-ok={ready.sizes}>At least one size on sale</li>
                </ul>
                <button
                  className="ws-button primary"
                  disabled={busy || !Object.values(ready).every(Boolean)}
                  onClick={() => setStatus("published", "Live in the shop now.")}
                >
                  Publish to the shop
                </button>
              </>
            ) : (
              <button className="ws-button ghost" disabled={busy} onClick={() => setStatus("draft", "Taken out of the shop. It’s a draft again.")}>
                Take out of the shop
              </button>
            )}
            {product.status !== "archived" && (
              <button className="ws-link" disabled={busy} onClick={() => setStatus("archived", "Archived.")}>
                Archive
              </button>
            )}
          </section>
        </>
      )}
    </Sheet>
  );
}

function VariantEditor({ product, mutate, busy }: { product: Product; mutate: WorkspaceProps["mutate"]; busy: boolean }) {
  const [editing, setEditing] = useState<string | "new" | "">("");
  return (
    <section className="ws-card">
      <div className="ws-card-head">
        <h3>Sizes and prices</h3>
        <button className="ws-button ghost small" onClick={() => setEditing("new")}>
          Add a size
        </button>
      </div>
      <p className="ws-muted">Stock counts are changed in Stock, so every change has a reason.</p>
      <ul className="ws-variants">
        {product.variants.map((v) =>
          editing === v.id ? (
            <li key={v.id}>
              <VariantForm product={product} variant={v} mutate={mutate} busy={busy} onDone={() => setEditing("")} />
            </li>
          ) : (
            <li key={v.id} className={v.active === false ? "off" : ""}>
              <span>
                <strong>
                  {v.size} · {v.color}
                </strong>
                <small>
                  {v.sku} ·{" "}
                  {v.fulfilmentMode === "made_to_order"
                    ? `made to order, ${v.leadTimeMinDays}–${v.leadTimeMaxDays} days`
                    : `${v.stockOnHand ?? 0} in Dubai, ${v.reservedQuantity ?? 0} held`}
                  {v.active === false ? " · hidden" : ""}
                </small>
              </span>
              <span>{money(v.priceMinor)}</span>
              <button className="ws-link" onClick={() => setEditing(v.id)}>
                Edit
              </button>
            </li>
          ),
        )}
        {editing === "new" && (
          <li>
            <VariantForm product={product} variant={null} mutate={mutate} busy={busy} onDone={() => setEditing("")} />
          </li>
        )}
      </ul>
    </section>
  );
}

function VariantForm({
  product,
  variant,
  mutate,
  busy,
  onDone,
}: {
  product: Product;
  variant: Variant | null;
  mutate: WorkspaceProps["mutate"];
  busy: boolean;
  onDone: () => void;
}) {
  const [mode, setMode] = useState(variant?.fulfilmentMode ?? "dubai_stock");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body: Record<string, unknown> = {
      sku: String(form.get("sku")).trim(),
      size: String(form.get("size")).trim(),
      color: String(form.get("color")).trim(),
      priceMinor: toFils(form.get("price")),
      fulfilmentMode: mode,
      active: form.get("active") === "on",
      reason: variant ? "Size details edited" : "New size added",
    };
    if (!variant) body.quantity = mode === "dubai_stock" ? Number(form.get("quantity") || 0) : 0;
    if (mode === "made_to_order") {
      body.leadTimeMinDays = Number(form.get("min"));
      body.leadTimeMaxDays = Number(form.get("max"));
    }
    const result = await mutate(
      `/api/admin/products/${product.id}/variants${variant ? `/${variant.id}` : ""}`,
      body,
      variant ? "Size saved." : "Size added.",
    );
    if (result) onDone();
  }
  return (
    <form className="ws-form ws-variant-form" onSubmit={submit}>
      <div className="ws-inline">
        <label>
          Size
          <input name="size" defaultValue={variant?.size} required maxLength={30} />
        </label>
        <label>
          Colour
          <input name="color" defaultValue={variant?.color} required maxLength={80} />
        </label>
        <label>
          Price (AED)
          <input name="price" inputMode="decimal" defaultValue={fromFils(variant?.priceMinor)} required pattern="\d+(\.\d{1,2})?" />
        </label>
      </div>
      <div className="ws-inline">
        <label>
          SKU
          <input name="sku" defaultValue={variant?.sku} required minLength={2} maxLength={80} />
        </label>
        <label>
          How it ships
          <select value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
            <option value="dubai_stock">From Dubai stock</option>
            <option value="made_to_order">Made to order in Kerala</option>
          </select>
        </label>
        {!variant && mode === "dubai_stock" && (
          <label>
            In Dubai now
            <input name="quantity" type="number" min={0} max={100000} defaultValue={0} required />
          </label>
        )}
      </div>
      {mode === "made_to_order" && (
        <div className="ws-inline">
          <label>
            Ready in at least (days)
            <input name="min" type="number" min={1} max={365} defaultValue={variant?.leadTimeMinDays ?? 10} required />
          </label>
          <label>
            At most (days)
            <input name="max" type="number" min={1} max={365} defaultValue={variant?.leadTimeMaxDays ?? 21} required />
          </label>
        </div>
      )}
      <label className="ws-check">
        <input type="checkbox" name="active" defaultChecked={variant?.active !== false} />
        On sale
      </label>
      <div className="ws-actions">
        <button className="ws-button primary small" disabled={busy}>
          Save size
        </button>
        <button type="button" className="ws-button ghost small" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

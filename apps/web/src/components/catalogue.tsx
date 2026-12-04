"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useShop } from "./shop-provider";
import { Icon, Knot } from "./icons";
import { money, type Product } from "@/lib/client/api";

export function CatalogueState() {
  const { loading, error, refresh } = useShop();
  return loading ? (
    <div
      className="skeleton-grid"
      aria-label="Loading the collection"
      aria-busy="true"
    >
      {[1, 2, 3, 4].map((v) => (
        <div className="skeleton-card" key={v}>
          <div />
          <span />
          <span />
        </div>
      ))}
    </div>
  ) : error ? (
    <div className="empty-state">
      <Icon name="leaf" size={36} />
      <h2>A little pause.</h2>
      <p>We couldn’t load the collection. Please try again.</p>
      <button className="button button-primary" onClick={refresh}>
        Try again
      </button>
    </div>
  ) : null;
}
export function ProductCard({
  product,
  priority = false,
}: {
  product: Product;
  priority?: boolean;
}) {
  const { saved, toggleSaved, catalogue } = useShop(),
    keep = saved.includes(product.id),
    sample = catalogue?.source === "sample" || product.isExample;
  return (
    <article className="product-card">
      <div className="product-card-image">
        <Link
          href={`/product/${product.slug}`}
          aria-label={`View ${product.name}`}
        >
          <Image
            src={
              product.images[0]?.url ||
              "/img/81e93ea2cba798e010a959bd1379e135.jpg"
            }
            alt={product.images[0]?.alt || product.name}
            fill
            sizes="(max-width: 640px) 48vw, (max-width: 1000px) 32vw, 25vw"
            priority={priority}
          />
        </Link>
        <span className={`product-label${sample ? " sample-label" : ""}`}>
          {sample
            ? "Sample piece"
            : product.variants.some(
                  (v) =>
                    v.fulfilmentMode === "dubai_stock" &&
                    v.availableQuantity > 0,
                )
              ? "In Dubai"
              : product.variants.some(
                    (v) => v.fulfilmentMode === "made_to_order",
                  )
                ? "Made to order"
                : "Unavailable"}
        </span>
        <button
          className={`save-button${keep ? " saved" : ""}`}
          onClick={() => toggleSaved(product.id)}
          aria-pressed={keep}
          aria-label={`${keep ? "Unsave" : "Save"} ${product.name}`}
        >
          <Icon name="heart" size={19} />
        </button>
      </div>
      <div className="product-card-meta">
        <span className="product-boutique">{product.boutiqueName}</span>
        <Link href={`/product/${product.slug}`}>
          <h3>{product.name}</h3>
        </Link>
        <div className="product-card-bottom">
          <span>{money(product.priceMinor)}</span>
          <span className="product-category">{product.category}</span>
        </div>
      </div>
    </article>
  );
}
export function HomeContent() {
  const { catalogue, loading, error } = useShop();
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Kerala soul. Dubai everyday.</p>
          <h1>
            Different hands.
            <br />
            <em>One thread.</em>
          </h1>
          <p className="hero-description">
            Beautiful pieces, thoughtful makers. Discover a little of home in
            the clothes you make your own.
          </p>
          <div className="hero-actions">
            <Link href="/shop" className="button button-primary">
              Explore the collection
            </Link>
            <Link href="/boutiques" className="underlined-link">
              Meet the boutiques
            </Link>
          </div>
          <div className="hero-footnote">
            <Knot />
            <span>
              A considered collection.
              <br />A more personal way to shop.
            </span>
          </div>
        </div>
        <div className="hero-image">
          <Image
            src="/img/81e93ea2cba798e010a959bd1379e135.jpg"
            alt="Linen co-ord from the NOOL sample collection, photographed in warm afternoon light"
            fill
            priority
            sizes="(max-width: 700px) 100vw, 52vw"
          />
          <span className="hero-image-note">
            THE EVERYDAY EDIT <span>01 / A first look</span>
          </span>
          <div className="hero-image-caption">
            <span>
              Soft linen.
              <br />
              Slow afternoons.
            </span>
            <Link
              href="/shop?category=Co-ords"
              className="round-link"
              aria-label="Explore co-ords"
            >
              <Icon name="plus" />
            </Link>
          </div>
        </div>
      </section>
      <div className="brand-values">
        <span>
          <Icon name="leaf" size={18} /> Thoughtfully curated
        </span>
        <span>
          <Icon name="boutique" size={18} /> Independent boutiques
        </span>
        <span>
          <Icon name="whatsapp" size={18} /> A personal conversation
        </span>
      </div>
      <section className="section collection-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Pieces to live in</p>
            <h2>
              The everyday <em>edit.</em>
            </h2>
          </div>
          <Link href="/shop" className="underlined-link">
            View the collection
          </Link>
        </div>
        {loading || error ? (
          <CatalogueState />
        ) : catalogue?.products.length ? (
          <div className="product-grid">
            {catalogue.products.slice(0, 4).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <h3>Good things are taking shape.</h3>
            <p>Our first collection will be here soon.</p>
          </div>
        )}
      </section>
      <section className="story-band">
        <div className="story-image">
          <Image
            src="/img/fbe92a12653d59fe4a5a5894c0ff09cf.jpg"
            fill
            sizes="(max-width: 700px) 100vw, 40vw"
            alt="Fabric and the hands behind the NOOL sample collection"
          />
        </div>
        <div className="story-copy">
          <p className="eyebrow">More than a label</p>
          <h2>
            Behind every piece,
            <br />
            <em>a pair of hands.</em>
          </h2>
          <p>
            NOOL means thread. We’re bringing together independent boutiques,
            individual points of view, and pieces that feel personal.
          </p>
          <Link href="/boutiques" className="underlined-link">
            Get to know the collection
          </Link>
          <Knot className="story-knot" />
        </div>
      </section>
      <section className="section how-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Simple, personal, considered</p>
            <h2>
              Your next favourite,
              <br className="mobile-only" /> <em>without the distance.</em>
            </h2>
          </div>
        </div>
        <div className="how-grid">
          <div>
            <span className="step-number">01</span>
            <h3>Find your piece</h3>
            <p>
              Explore the collection, choose your size and keep your favourites
              close.
            </p>
          </div>
          <div>
            <span className="step-number">02</span>
            <h3>Make it a conversation</h3>
            <p>
              When ordering opens, send your request to NOOL through WhatsApp.
            </p>
          </div>
          <div>
            <span className="step-number">03</span>
            <h3>Leave the details to us</h3>
            <p>
              Our team confirms availability, the final price and delivery with
              you.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
export function ShopContent() {
  const { catalogue, loading, error, saved } = useShop();
  const [query, setQuery] = useState(""),
    [category, setCategory] = useState("All"),
    [boutique, setBoutique] = useState("All"),
    [sort, setSort] = useState("curated"),
    [onlySaved, setOnlySaved] = useState(false),
    [initialized, setInitialized] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setQuery((params.get("q") || "").slice(0, 200));
    setCategory(params.get("category") || "All");
    setBoutique(params.get("boutique") || "All");
    setOnlySaved(params.get("saved") === "true");
    const order = params.get("sort");
    setSort(order === "price-up" || order === "price-down" ? order : "curated");
    if (params.get("focus") === "search") searchRef.current?.focus();
    setInitialized(true);
  }, []);
  useEffect(() => {
    if (!initialized) return;
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (category !== "All") params.set("category", category);
    if (boutique !== "All") params.set("boutique", boutique);
    if (sort !== "curated") params.set("sort", sort);
    if (onlySaved) params.set("saved", "true");
    const suffix = params.toString();
    window.history.replaceState(
      window.history.state,
      "",
      `/shop${suffix ? `?${suffix}` : ""}`,
    );
  }, [initialized, query, category, boutique, sort, onlySaved]);
  const categories = [
    "All",
    ...new Set(catalogue?.products.map((p) => p.category) || []),
  ];
  const products = useMemo(() => {
    const source =
      catalogue?.products.filter(
        (p) =>
          (category === "All" || p.category === category) &&
          (boutique === "All" || p.boutiqueId === boutique) &&
          (!onlySaved || saved.includes(p.id)) &&
          `${p.name} ${p.boutiqueName} ${p.material} ${p.category}`
            .toLowerCase()
            .includes(query.toLowerCase()),
      ) || [];
    return sort === "price-up"
      ? source.slice().sort((a, b) => a.priceMinor - b.priceMinor)
      : sort === "price-down"
        ? source.slice().sort((a, b) => b.priceMinor - a.priceMinor)
        : source;
  }, [catalogue, category, boutique, onlySaved, saved, query, sort]);
  const reset = () => {
    setCategory("All");
    setBoutique("All");
    setQuery("");
    setOnlySaved(false);
  };
  return (
    <div className="section shop-page">
      <div className="page-heading">
        <p className="eyebrow">Find your next favourite</p>
        <h1>
          {onlySaved ? (
            <>
              Your saved <em>pieces.</em>
            </>
          ) : (
            <>
              A considered <em>collection.</em>
            </>
          )}
        </h1>
        <p>Easy shapes. Beautiful details. A little of something you.</p>
      </div>
      <div className="shop-tools">
        <label className="search-field">
          <Icon name="search" size={20} />
          <input
            ref={searchRef}
            aria-label="Search pieces, boutiques and materials"
            placeholder="Search pieces, boutiques, materials…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              className="icon-button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
            >
              <Icon name="close" size={17} />
            </button>
          )}
        </label>
        <label className="sort-field">
          <span className="sr-only">Sort collection</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="curated">Curated for you</option>
            <option value="price-up">Price: low to high</option>
            <option value="price-down">Price: high to low</option>
          </select>
        </label>
      </div>
      <div className="filter-row" aria-label="Filter by category">
        {categories.map((item) => (
          <button
            key={item}
            className={`filter-pill${category === item ? " selected" : ""}`}
            aria-pressed={category === item}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
        <button
          className={`filter-pill saved-filter${onlySaved ? " selected" : ""}`}
          aria-pressed={onlySaved}
          onClick={() => setOnlySaved(!onlySaved)}
        >
          <Icon name="heart" size={16} /> Saved
        </button>
      </div>
      <div className="results-heading">
        <span>
          {loading
            ? "Finding the collection…"
            : `${products.length} ${products.length === 1 ? "piece" : "pieces"}`}
          {catalogue?.source === "sample" && " · Sample collection"}
        </span>
        {boutique !== "All" && (
          <button className="text-link" onClick={() => setBoutique("All")}>
            Clear boutique filter
          </button>
        )}
      </div>
      {loading || error ? (
        <CatalogueState />
      ) : products.length ? (
        <div className="product-grid">
          {products.map((product, index) => (
            <ProductCard
              key={product.id}
              product={product}
              priority={index < 4}
            />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <Icon name={onlySaved ? "heart" : "search"} size={38} />
          <h2>
            {onlySaved ? "Keep something close." : "Nothing here just yet."}
          </h2>
          <p>
            {onlySaved
              ? "Tap the heart on a piece to save it for later."
              : "Try a different search or give the filters a fresh start."}
          </p>
          <button onClick={reset} className="button button-primary">
            Explore all pieces
          </button>
        </div>
      )}
    </div>
  );
}
export function BoutiquesContent() {
  const { catalogue, loading, error } = useShop();
  return (
    <div className="section boutiques-page">
      <div className="page-heading">
        <p className="eyebrow">Many points of view. One collection.</p>
        <h1>
          The hands behind
          <br />
          <em>the thread.</em>
        </h1>
        <p>
          Independent spirit. Individual stories. Get to know the world we’re
          bringing together.
        </p>
      </div>
      {catalogue?.source === "sample" && (
        <div className="notice subtle">
          <Icon name="leaf" size={20} />
          <p>
            These are sample boutique profiles for our first look. Confirmed
            partners will be announced when the collection opens.
          </p>
        </div>
      )}
      {loading || error ? (
        <CatalogueState />
      ) : (
        <div className="boutique-grid">
          {catalogue?.boutiques.map((b) => (
            <article key={b.id} className="boutique-card">
              <div className="boutique-image">
                <Image
                  src={
                    b.image ||
                    catalogue.products.find((p) => p.boutiqueId === b.id)
                      ?.images[0]?.url ||
                    "/img/74c6a7b2dba8599c21ad86981f31c407.jpg"
                  }
                  alt={b.name}
                  fill
                  sizes="(max-width: 640px) 100vw, 33vw"
                />
              </div>
              <div className="boutique-content">
                <p className="eyebrow">
                  {b.town || "Kerala"}
                  {b.isExample && " · Sample profile"}
                </p>
                <h2>{b.name}</h2>
                <p>{b.description}</p>
                <Link
                  href={`/shop?boutique=${encodeURIComponent(b.id)}`}
                  className="underlined-link"
                >
                  Explore the pieces
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
export function ProductContent({ slug }: { slug: string }) {
  const { catalogue, loading, error, add, saved, toggleSaved } = useShop();
  const product = catalogue?.products.find((p) => p.slug === slug),
    [variantId, setVariantId] = useState(""),
    [photo, setPhoto] = useState(0),
    [showSizeError, setShowSizeError] = useState(false);
  const guide = useRef<HTMLDialogElement>(null),
    sample = catalogue?.source === "sample" || product?.isExample;
  useEffect(() => {
    setVariantId("");
    setPhoto(0);
  }, [slug]);
  if (loading || error)
    return (
      <div className="section">
        <CatalogueState />
      </div>
    );
  if (!product)
    return (
      <div className="section empty-state">
        <Icon name="leaf" size={40} />
        <h1>This piece isn’t here.</h1>
        <p>It may have left the collection. There’s more to discover.</p>
        <Link href="/shop" className="button button-primary">
          Explore the collection
        </Link>
      </div>
    );
  const variant =
      product.variants.find((v) => v.id === variantId) ||
      (product.variants.length === 1 ? product.variants[0] : undefined),
    available =
      sample ||
      (variant
        ? variant.fulfilmentMode === "made_to_order" ||
          variant.availableQuantity > 0
        : true),
    currentImage = product.images[photo] || product.images[0];
  const putInBag = () => {
    if (!variant) {
      setShowSizeError(true);
      document.getElementById("size-options")?.focus();
      return;
    }
    add({ productId: product.id, variantId: variant.id, quantity: 1 });
    setShowSizeError(false);
  };
  return (
    <>
      <div className="section product-page">
        <div className="breadcrumbs">
          <Link href="/shop">Collection</Link>
          <Icon name="chevron" size={12} />
          <span>{product.name}</span>
        </div>
        <div className="product-layout">
          <div className="product-gallery">
            <div className="product-main-image">
              {currentImage && (
                <Image
                  src={currentImage.url}
                  alt={currentImage.alt || product.name}
                  fill
                  priority
                  sizes="(max-width: 700px) 100vw, 50vw"
                />
              )}
              <button
                className={`save-button${saved.includes(product.id) ? " saved" : ""}`}
                onClick={() => toggleSaved(product.id)}
                aria-pressed={saved.includes(product.id)}
                aria-label={`${saved.includes(product.id) ? "Unsave" : "Save"} ${product.name}`}
              >
                <Icon name="heart" />
              </button>
              {sample && <span className="product-label">Sample piece</span>}
            </div>
            {product.images.length > 1 && (
              <div className="gallery-thumbs">
                {product.images.map((img, index) => (
                  <button
                    key={`${img.url}-${index}`}
                    aria-label={`View image ${index + 1}`}
                    aria-pressed={photo === index}
                    className={photo === index ? "selected" : ""}
                    onClick={() => setPhoto(index)}
                  >
                    <Image src={img.url} alt="" width={80} height={100} />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="product-details">
            <Link
              href={`/shop?boutique=${encodeURIComponent(product.boutiqueId)}`}
              className="eyebrow product-maker"
            >
              {product.boutiqueName}
            </Link>
            <h1>{product.name}</h1>
            <div className="product-price">
              {money(variant?.priceMinor ?? product.priceMinor)}
              {sample && <span>Sample price</span>}
            </div>
            <p className="product-description">{product.description}</p>
            <div className="size-title">
              <span>Choose your size</span>
              <button
                className="underlined-link"
                onClick={() => guide.current?.showModal()}
              >
                Finding your fit
              </button>
            </div>
            <div
              id="size-options"
              className="size-options"
              tabIndex={-1}
              role="group"
              aria-label="Size and colour"
              aria-describedby={showSizeError ? "size-error" : undefined}
            >
              {product.variants.map((v) => (
                <button
                  key={v.id}
                  className={variant?.id === v.id ? "selected" : ""}
                  aria-pressed={variant?.id === v.id}
                  disabled={
                    !sample &&
                    v.fulfilmentMode === "dubai_stock" &&
                    v.availableQuantity <= 0
                  }
                  onClick={() => {
                    setVariantId(v.id);
                    setShowSizeError(false);
                  }}
                >
                  {v.size}
                  {product.variants.some((x) => x.color !== v.color) && (
                    <span>{v.color}</span>
                  )}
                </button>
              ))}
            </div>
            {showSizeError && (
              <p id="size-error" role="alert" className="field-error">
                Choose a size first.
              </p>
            )}
            {variant?.color && (
              <p className="color-note">Colour: {variant.color}</p>
            )}
            <button
              className="button button-primary product-add"
              disabled={!available}
              onClick={putInBag}
            >
              <Icon name="bag" size={19} />
              {sample
                ? "Add to preview bag"
                : available
                  ? "Add to bag"
                  : "Currently unavailable"}
            </button>
            <div className="product-reassurance">
              <Icon
                name={
                  sample
                    ? "leaf"
                    : variant?.fulfilmentMode === "made_to_order"
                      ? "clock"
                      : "box"
                }
                size={20}
              />
              <p>
                {sample
                  ? "A sample from our first look. This piece is not available to order yet."
                  : variant?.fulfilmentMode === "made_to_order"
                    ? `Made to order. ${variant.leadTimeMinDays && variant.leadTimeMaxDays ? `Estimated ${variant.leadTimeMinDays}–${variant.leadTimeMaxDays} days. ` : ""}Our team confirms your delivery date.`
                    : "Availability and delivery are confirmed by the NOOL team before your order is accepted."}
              </p>
            </div>
            <div className="detail-accordions">
              <details open>
                <summary>The details</summary>
                <p>
                  {product.material ||
                    "Material details will be confirmed with the boutique."}
                </p>
                <p>
                  {product.care ||
                    "Care instructions will be confirmed for this piece."}
                </p>
              </details>
              <details>
                <summary>Delivery & returns</summary>
                <p>
                  {sample
                    ? "Delivery dates and return terms will be available when real inventory is published."
                    : "Our team confirms the delivery fee, timing and applicable return terms before you accept your order. Ready pieces and made-to-order pieces may arrive separately."}
                </p>
                <Link className="text-link" href="/help">
                  How shopping with NOOL works
                </Link>
              </details>
            </div>
          </div>
        </div>
        <dialog ref={guide} className="size-dialog">
          <div className="dialog-heading">
            <h2>Finding your fit</h2>
            <button
              className="icon-button"
              onClick={() => guide.current?.close()}
              aria-label="Close size guide"
            >
              <Icon name="close" />
            </button>
          </div>
          <p>
            Every boutique has its own approach to fit. Check the garment’s
            measurements with our team before confirming your order.
          </p>
          <p>
            Have your bust, waist and hip measurements ready, plus the fit you
            prefer. We’ll help you choose.
          </p>
          {sample && (
            <div className="notice subtle">
              Measurements for sample pieces have not been verified.
            </div>
          )}
          <button
            className="button button-primary"
            onClick={() => guide.current?.close()}
          >
            Got it
          </button>
        </dialog>
      </div>
      {catalogue && (
        <section className="section related-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">A few more to love</p>
              <h2>
                Keep <em>exploring.</em>
              </h2>
            </div>
          </div>
          <div className="product-grid">
            {catalogue.products
              .filter((p) => p.id !== product.id)
              .slice(0, 4)
              .map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
          </div>
        </section>
      )}
    </>
  );
}

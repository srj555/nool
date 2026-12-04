import { notFound } from "next/navigation";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "NOOL viewport review",
  robots: { index: false, follow: false },
};

export default async function ViewportReview({
  searchParams,
}: {
  searchParams: Promise<{ width?: string; path?: string }>;
}) {
  if (
    process.env.NOOL_QA_HARNESS !== "true" ||
    process.env.NOOL_COMMERCE_ENABLED === "true"
  )
    notFound();
  const query = await searchParams;
  const width = [320, 390, 768, 1280].includes(Number(query.width))
    ? Number(query.width)
    : 390;
  const path =
    query.path &&
    /^\/(shop|bag|login|account|admin(?:\/login)?|boutiques)?$/.test(query.path)
      ? query.path
      : "/";
  return (
    <main
      style={{
        background: "#e9ebe8",
        minHeight: "100vh",
        padding: "20px",
        color: "#1f211d",
      }}
    >
      <h1
        style={{ fontFamily: "system-ui", fontSize: "20px", margin: "0 0 8px" }}
      >
        NOOL responsive review
      </h1>
      <p
        style={{
          margin: "0 0 14px",
          fontFamily: "system-ui",
          fontSize: "14px",
        }}
      >
        Real application inside a {width}px viewport. Browser layout test;
        physical device testing remains separate.
      </p>
      <nav
        aria-label="Viewport widths"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "8px",
          marginBottom: "20px",
        }}
      >
        {[320, 390, 768, 1280].map((size) => (
          <Link
            key={size}
            href={`/qa?width=${size}&path=${encodeURIComponent(path)}`}
            style={{
              padding: "10px 14px",
              background: width === size ? "#1f211d" : "white",
              color: width === size ? "white" : "#1f211d",
              borderRadius: "8px",
              textDecoration: "none",
            }}
          >
            {size}px
          </Link>
        ))}
      </nav>
      <iframe
        title="NOOL application viewport"
        src={path}
        width={width}
        height={844}
        style={{
          display: "block",
          border: "1px solid #90958d",
          background: "white",
          margin: "0 auto",
          maxWidth: "none",
          borderRadius: "8px",
        }}
      />
    </main>
  );
}

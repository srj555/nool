import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { ShopProvider } from "@/components/shop-provider";
import { SiteShell } from "@/components/site-shell";
import "./globals.css";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: {
    default: "NOOL — Different hands. One thread.",
    template: "%s | NOOL",
  },
  description:
    "A considered connection between independent Kerala boutiques and Dubai. Explore a first look at NOOL.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f8f6f0",
  viewportFit: "cover",
};
export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await headers();
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <ShopProvider>
          <SiteShell>{children}</SiteShell>
        </ShopProvider>
      </body>
    </html>
  );
}

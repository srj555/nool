"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Icon, Knot, type IconName } from "./icons";
import { useShop } from "./shop-provider";
export function Logo() {
  return (
    <span className="brand-word">
      nool
      <span className="brand-dot" />
      <Knot />
    </span>
  );
}
export function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname(),
    { cart, config } = useShop();
  const count = cart.reduce((sum, item) => sum + item.quantity, 0),
    admin = pathname.startsWith("/admin");
  const navigation: { href: string; label: string; icon: IconName }[] = [
    { href: "/", label: "Home", icon: "home" },
    { href: "/shop", label: "Explore", icon: "search" },
    { href: "/boutiques", label: "Boutiques", icon: "boutique" },
    { href: "/account", label: "You", icon: "user" },
    { href: "/bag", label: "Bag", icon: "bag" },
  ];
  const active = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);
  if (pathname === "/qa") return <>{children}</>;
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      {!admin && config?.demo && (
        <div className="announcement">
          Demo store <span aria-hidden="true">·</span> Practice data. Nothing
          here is a real order.
        </div>
      )}
      {!admin && !config?.demo && config?.mode !== "live" && (
        <div className="announcement">
          A first look at NOOL <span aria-hidden="true">·</span> Sample
          collection. Orders open soon.
        </div>
      )}
      <header className={`site-header${admin ? " admin-header" : ""}`}>
        <div className="header-inner">
          <Link href="/" aria-label="NOOL home" className="logo-link">
            <Logo />
          </Link>
          {admin ? (
            <span className="workspace-label">The order desk</span>
          ) : (
            <nav className="desktop-nav" aria-label="Main navigation">
              <Link
                aria-current={pathname === "/" ? "page" : undefined}
                href="/"
              >
                The edit
              </Link>
              <Link
                aria-current={pathname.startsWith("/shop") ? "page" : undefined}
                href="/shop"
              >
                Shop all
              </Link>
              <Link
                aria-current={
                  pathname.startsWith("/boutiques") ? "page" : undefined
                }
                href="/boutiques"
              >
                Our boutiques
              </Link>
            </nav>
          )}
          <div className="header-actions">
            {admin ? (
              <Link href="/" className="text-link">
                View shop
              </Link>
            ) : (
              <>
                <Link
                  className="icon-button"
                  href="/shop?focus=search"
                  aria-label="Search the collection"
                >
                  <Icon name="search" />
                </Link>
                <Link
                  className="icon-button desktop-only"
                  href="/account"
                  aria-label="Your account"
                >
                  <Icon name="user" />
                </Link>
                <Link
                  className="icon-button bag-icon"
                  href="/bag"
                  aria-label={`Bag, ${count} ${count === 1 ? "piece" : "pieces"}`}
                >
                  <Icon name="bag" />
                  {count > 0 && (
                    <span className="bag-count">
                      {count > 9 ? "9+" : count}
                    </span>
                  )}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main
        id="main-content"
        className={admin ? "admin-main" : "site-main"}
        tabIndex={-1}
      >
        {children}
      </main>
      {!admin && (
        <>
          <footer className="site-footer">
            <div className="footer-inner">
              <div>
                <Link href="/" aria-label="NOOL home">
                  <Logo />
                </Link>
                <p>Different hands. One thread.</p>
                <span className="footer-note">
                  A considered connection between Kerala and Dubai.
                </span>
              </div>
              <div className="footer-links">
                <Link href="/boutiques">The boutiques</Link>
                <Link href="/help">How it works</Link>
                <Link href="/privacy">Privacy</Link>
                <Link href="/terms">Shopping with NOOL</Link>
                <Link href="/admin/login">Team sign in</Link>
              </div>
            </div>
            <div className="footer-bottom">
              <span>© {new Date().getFullYear()} NOOL</span>
              <span>Made of many stories.</span>
            </div>
          </footer>
          <nav className="mobile-nav" aria-label="Mobile navigation">
            {navigation.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={active(item.href) ? "active" : ""}
                aria-current={active(item.href) ? "page" : undefined}
              >
                <span className="nav-icon">
                  <Icon name={item.icon} size={21} />
                  {item.href === "/bag" && count > 0 && (
                    <span className="nav-count">{count}</span>
                  )}
                </span>
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>
        </>
      )}
    </>
  );
}

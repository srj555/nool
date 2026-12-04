import type { CSSProperties } from "react";
export type IconName =
  | "bag"
  | "heart"
  | "user"
  | "search"
  | "home"
  | "boutique"
  | "plus"
  | "minus"
  | "close"
  | "check"
  | "chevron"
  | "back"
  | "shield"
  | "box"
  | "whatsapp"
  | "mail"
  | "logout"
  | "sliders"
  | "clock"
  | "leaf"
  | "copy";
export function Icon({
  name,
  size = 22,
  className,
  style,
}: {
  name: IconName;
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const paths: Record<IconName, React.ReactNode> = {
    bag: (
      <>
        <path d="M5 7h14l1 14H4L5 7Z" />
        <path d="M8 8V6a4 4 0 0 1 8 0v2" />
      </>
    ),
    heart: (
      <path d="M20.8 4.6a5.4 5.4 0 0 0-7.7 0L12 5.8l-1.1-1.2a5.4 5.4 0 0 0-7.7 7.6L12 21l8.8-8.8a5.4 5.4 0 0 0 0-7.6Z" />
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
      </>
    ),
    search: (
      <>
        <circle cx="10.7" cy="10.7" r="6.7" />
        <path d="m16 16 5 5" />
      </>
    ),
    home: (
      <>
        <path d="m3 10 9-7 9 7v11h-6v-7H9v7H3V10Z" />
      </>
    ),
    boutique: (
      <>
        <path d="M3 9 5 3h14l2 6M4 13v8h16v-8M9 21v-7h6v7" />
        <path d="M3 9v2a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0V9H3Z" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    minus: <path d="M5 12h14" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    check: <path d="m5 12 4 4L19 6" />,
    chevron: <path d="m8 5 7 7-7 7" />,
    back: <path d="m15 5-7 7 7 7" />,
    shield: (
      <>
        <path d="m12 2 8 3v6c0 5-4 8-8 11-4-3-8-6-8-11V5l8-3Z" />
        <path d="m8 11 3 3 5-6" />
      </>
    ),
    box: (
      <>
        <path d="m12 2 9 5v10l-9 5-9-5V7l9-5Z" />
        <path d="m3 7 9 5 9-5M12 12v10M7 4.8l10 5.5" />
      </>
    ),
    whatsapp: (
      <>
        <path d="M20.5 11.7a8.5 8.5 0 0 1-12.8 7.4L3 20.5l1.4-4.6A8.5 8.5 0 1 1 20.5 11.7Z" />
        <path d="M8 7.2c-.5 2.7 3 6.8 6 7.5l1.7-1.8-2.5-1.2-.9 1c-1.2-.7-2.3-1.9-2.8-3l.8-.9L9.3 7Z" />
      </>
    ),
    mail: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3 6 9 7 9-7" />
      </>
    ),
    logout: (
      <>
        <path d="M9 3H4v18h5M9 12h12m-4-4 4 4-4 4" />
      </>
    ),
    sliders: (
      <>
        <path d="M4 6h16M4 12h16M4 18h16" />
        <circle cx="8" cy="6" r="2" />
        <circle cx="16" cy="12" r="2" />
        <circle cx="9" cy="18" r="2" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    leaf: (
      <>
        <path d="M20 3c-11-2-19 6-13 12 6 6 14-2 13-12Z" />
        <path d="M4 21 16 8" />
      </>
    ),
    copy: (
      <>
        <rect x="8" y="8" width="12" height="13" rx="2" />
        <path d="M16 8V3H3v13h5" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      style={style}
    >
      {paths[name]}
    </svg>
  );
}
export function Knot({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 68 40"
      width="50"
      height="30"
      fill="none"
      className={`knot ${className}`}
      aria-hidden="true"
    >
      <path
        d="M3 27C13 27 18 8 31 10c14 2 13 24 1 23-13-1-7-23 6-22 16 1 11 24 0 22-11-2-3-15 8-12 8 3 13 4 19-1"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

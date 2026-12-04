"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import {
  api,
  PENDING_REQUEST_KEY,
  type ShopConfig,
  type Catalogue,
  type CartLine,
  type Session,
} from "@/lib/client/api";
const CART_KEY = "nool.production.bag.v1";
const SAVED_KEY = "nool.production.saved.v1";
type ShopContextValue = {
  config: ShopConfig | null;
  catalogue: Catalogue | null;
  loading: boolean;
  error: boolean;
  refresh: () => void;
  cart: CartLine[];
  hydrated: boolean;
  add: (line: CartLine) => void;
  quantity: (variantId: string, next: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
  saved: string[];
  toggleSaved: (id: string) => void;
  announce: (message: string) => void;
  session: Session | null;
  sessionLoading: boolean;
  refreshSession: () => Promise<Session | null>;
};
const ShopContext = createContext<ShopContextValue | null>(null);
export function ShopProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<ShopConfig | null>(null),
    [catalogue, setCatalogue] = useState<Catalogue | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(false),
    [revision, setRevision] = useState(0);
  const [cart, setCart] = useState<CartLine[]>([]),
    [saved, setSaved] = useState<string[]>([]),
    [hydrated, setHydrated] = useState(false),
    [toast, setToast] = useState(""),
    [session, setSession] = useState<Session | null>(null),
    [sessionLoading, setSessionLoading] = useState(true);
  const refreshSession = useCallback(async () => {
    setSessionLoading(true);
    try {
      const data = await api<Session>("/api/auth/session");
      setSession(data);
      return data;
    } catch {
      setSession(null);
      return null;
    } finally {
      setSessionLoading(false);
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    Promise.all([
      api<ShopConfig>("/api/config", { signal: controller.signal }),
      api<Catalogue>("/api/catalog", { signal: controller.signal }),
    ])
      .then(([c, p]) => {
        setConfig(c);
        setCatalogue(p);
      })
      .catch((e) => {
        if (e?.name !== "AbortError") setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision]);
  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);
  useEffect(() => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      if (Array.isArray(value))
        setCart(
          value
            .filter(
              (v): v is CartLine =>
                !!v &&
                typeof v.variantId === "string" &&
                typeof v.productId === "string" &&
                Number.isInteger(v.quantity) &&
                v.quantity > 0 &&
                v.quantity <= 9,
            )
            .slice(0, 40),
        );
      const keep: unknown = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]");
      if (Array.isArray(keep))
        setSaved(
          keep.filter((v): v is string => typeof v === "string").slice(0, 100),
        );
    } catch {
      /* Storage is optional. */
    }
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (hydrated)
      try {
        localStorage.setItem(CART_KEY, JSON.stringify(cart));
        localStorage.setItem(SAVED_KEY, JSON.stringify(saved));
      } catch {
        /* Continue without persistent browser storage. */
      }
  }, [cart, saved, hydrated]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 4200);
    return () => clearTimeout(id);
  }, [toast]);
  const resetPending = () => {
    try {
      sessionStorage.removeItem(PENDING_REQUEST_KEY);
    } catch {
      /* Browser storage is optional. */
    }
  };
  const add = (line: CartLine) => {
    resetPending();
    setCart((previous) => {
      const existing = previous.find((v) => v.variantId === line.variantId);
      return existing
        ? previous.map((v) =>
            v.variantId === line.variantId
              ? { ...v, quantity: Math.min(9, v.quantity + line.quantity) }
              : v,
          )
        : [...previous, { ...line, quantity: Math.min(9, line.quantity) }];
    });
    setToast("Added to your bag.");
  };
  return (
    <ShopContext.Provider
      value={{
        config,
        catalogue,
        loading,
        error,
        refresh: () => setRevision((v) => v + 1),
        cart,
        hydrated,
        add,
        quantity: (id, next) => {
          resetPending();
          setCart((v) =>
            v.map((line) =>
              line.variantId === id
                ? { ...line, quantity: Math.max(1, Math.min(9, next)) }
                : line,
            ),
          );
        },
        remove: (id) => {
          resetPending();
          setCart((v) => v.filter((line) => line.variantId !== id));
        },
        clear: () => {
          resetPending();
          setCart([]);
        },
        saved,
        toggleSaved: (id) =>
          setSaved((v) =>
            v.includes(id) ? v.filter((x) => x !== id) : [...v, id],
          ),
        announce: setToast,
        session,
        sessionLoading,
        refreshSession,
      }}
    >
      {children}
      <div
        role="status"
        aria-live="polite"
        className={`toast${toast ? " toast-visible" : ""}`}
      >
        {toast}
      </div>
    </ShopContext.Provider>
  );
}
export function useShop() {
  const value = useContext(ShopContext);
  if (!value) throw new Error("Shop provider is required");
  return value;
}

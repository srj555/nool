/** Public API contract. Amounts are integer AED fils (100 fils = AED 1). */
export type ApiError = {
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
};
export type ApiResult<T> =
  { data: T; error: null } | { data: null; error: ApiError };
export const EMIRATES = [
  "Dubai",
  "Abu Dhabi",
  "Sharjah",
  "Ajman",
  "Umm Al Quwain",
  "Ras Al Khaimah",
  "Fujairah",
] as const;
export type Emirate = (typeof EMIRATES)[number];
export type FulfilmentMode = "dubai_stock" | "made_to_order";
export type StaffRole = "owner" | "operations" | "catalogue";
export type ProductImage = { url: string; alt: string };
export type Boutique = {
  id: string;
  slug: string;
  name: string;
  town: string;
  description: string;
  image: string | null;
  isExample?: boolean;
};
export type Variant = {
  id: string;
  sku: string;
  size: string;
  color: string;
  priceMinor: number;
  availableQuantity: number;
  stockOnHand?: number;
  reservedQuantity?: number;
  fulfilmentMode: FulfilmentMode;
  leadTimeMinDays: number | null;
  leadTimeMaxDays: number | null;
};
export type Product = {
  id: string;
  slug: string;
  name: string;
  description: string;
  boutiqueId: string;
  boutiqueName: string;
  category: string;
  images: ProductImage[];
  material: string;
  care: string;
  variants: Variant[];
  priceMinor: number;
  isExample?: boolean;
  status?: "draft" | "published" | "archived";
};
export type Catalogue = {
  source: "sample" | "database";
  products: Product[];
  boutiques: Boutique[];
};
export type PublicConfig = {
  mode: "preview" | "live";
  catalogueSource: "sample" | "database";
  orderingEnabled: boolean;
  authEnabled: boolean;
  staffAuthEnabled: boolean;
  businessWhatsappConfigured: boolean;
  currency: "AED";
  messages: string[];
};
export type SessionView = {
  authenticated: boolean;
  user: { id: string; email: string } | null;
  staff: { role: StaffRole; needsMfa: boolean; canAccess: boolean } | null;
  mfa: { required: boolean; enrolled: boolean; factorId?: string };
};
export type RequestStatus =
  | "requested"
  | "quoted"
  | "confirmed"
  | "packed"
  | "dispatched"
  | "delivered"
  | "cancelled"
  | "expired";
export type RequestLine = {
  variantId: string;
  sku: string;
  productName: string;
  boutiqueName: string;
  size: string;
  color: string;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
  fulfilmentMode: FulfilmentMode;
  leadTimeMinDays: number | null;
  leadTimeMaxDays: number | null;
};
export type RequestCustomer = {
  name: string;
  email?: string;
  phone?: string;
  emirate: Emirate;
};
export type CreateRequestInput = {
  items: {
    variantId: string;
    quantity: number;
    expectedUnitPriceMinor: number;
  }[];
  customer: RequestCustomer;
  note?: string;
  expectedSubtotalMinor: number;
  idempotencyKey: string;
};
export type RequestRecord = {
  id: string;
  reference: string;
  status: RequestStatus;
  version: number;
  items: RequestLine[];
  customer: RequestCustomer;
  note: string;
  subtotalMinor: number;
  shippingMinor: number | null;
  totalMinor: number | null;
  deliveryNote: string | null;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  whatsappUrl: string | null;
  paymentStatus: "not_collected";
};
export type RequestList = { requests: RequestRecord[] };
export type MfaEnrollment = {
  factorId: string;
  qrCode: string;
  secret: string;
  uri: string;
};
export type AdminDashboard = {
  requests: RequestRecord[];
  products: Product[];
  boutiques: Boutique[];
  metrics: {
    pendingRequests: number;
    confirmedOrders: number;
    lowStockVariants: number;
    publishedProducts: number;
  };
};
export type QuoteInput = {
  shippingMinor: number;
  deliveryNote: string;
  expectedVersion: number;
};
export type ConfirmInput = { expectedVersion: number; customerAccepted: true };
export type StatusInput = {
  status: RequestStatus;
  expectedVersion: number;
  note?: string;
};
export type ProductDraftInput = {
  boutiqueId: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  material?: string;
  care?: string;
  images?: ProductImage[];
  photographyPermissionConfirmed?: boolean;
  variants: {
    sku: string;
    size: string;
    color: string;
    priceMinor: number;
    quantity: number;
    fulfilmentMode: FulfilmentMode;
    leadTimeMinDays?: number | null;
    leadTimeMaxDays?: number | null;
  }[];
};

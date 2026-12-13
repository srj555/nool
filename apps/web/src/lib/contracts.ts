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
  /** Staff-only fields. */
  active?: boolean;
  sellerAgreementConfirmed?: boolean;
  contactName?: string | null;
  productCount?: number;
  publishedCount?: number;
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
  active?: boolean;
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
  photographyPermissionConfirmed?: boolean;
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
  demo: boolean;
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
  whatsappOpenedAt?: string | null;
};
export type RequestList = { requests: RequestRecord[] };
export type MfaEnrollment = {
  factorId: string;
  qrCode: string;
  secret: string;
  uri: string;
};
export type AdminDashboard = {
  role: StaffRole;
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
export type InventoryVariant = {
  id: string;
  productId: string;
  productName: string;
  productStatus: "draft" | "published" | "archived";
  boutiqueName: string;
  sku: string;
  size: string;
  color: string;
  priceMinor: number;
  stockOnHand: number;
  reservedQuantity: number;
  availableQuantity: number;
  fulfilmentMode: FulfilmentMode;
  leadTimeMinDays: number | null;
  leadTimeMaxDays: number | null;
  active: boolean;
  /** Owner only. */
  wholesaleMinor?: number | null;
  wholesaleCurrency?: "AED" | "INR" | null;
  landedAedMinor?: number | null;
};
export type InventoryMovement = {
  id: string;
  variantId: string;
  sku: string;
  requestId: string | null;
  delta: number;
  reservedDelta: number;
  reason: string;
  actorEmail: string | null;
  createdAt: string;
};
export type AdminInventory = {
  variants: InventoryVariant[];
  movements: InventoryMovement[];
};
export type StaffMember = {
  userId: string;
  email: string;
  role: StaffRole;
  active: boolean;
  createdAt: string;
  isYou: boolean;
};
export type CommerceSettings = {
  orderingEnabled: boolean;
  whatsappNumber: string | null;
  defaultDeliveryMinor: number;
  freeDeliveryThresholdMinor: number;
  supportEmail: string | null;
  updatedAt: string;
};
export type ActivityEvent = {
  id: string;
  action: string;
  entityId: string | null;
  details: Record<string, unknown>;
  actorEmail: string | null;
  createdAt: string;
};
export type AdminInsights = {
  funnel: {
    requests30d: number;
    whatsappOpened30d: number;
    quoted30d: number;
    confirmed30d: number;
    delivered30d: number;
    confirmedValue30dMinor: number;
  } | null;
  stock: {
    physicalUnits: number;
    reservedUnits: number;
    sellableUnits: number;
    madeToOrderVariants: number;
    activeBoutiques: number;
  };
  byStatus: Partial<Record<RequestStatus, number>>;
};

import {
  EMIRATES,
  type CreateRequestInput,
  type RequestLine,
  type RequestStatus,
  type Variant,
} from "../contracts";
import { AppError } from "./errors";

export function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new AppError(
      400,
      "INVALID_INPUT",
      "Please check the information and try again.",
    );
  return value as Record<string, unknown>;
}
export function text(
  value: unknown,
  field: string,
  min = 1,
  max = 200,
): string {
  if (typeof value !== "string")
    throw new AppError(400, "INVALID_INPUT", `Please provide ${field}.`, {
      [field]: "This field is required.",
    });
  const clean = value.trim();
  if (
    clean.length < min ||
    clean.length > max ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(clean)
  )
    throw new AppError(400, "INVALID_INPUT", `Please check ${field}.`, {
      [field]: `Use ${min}–${max} characters.`,
    });
  return clean;
}
export function integer(
  value: unknown,
  field: string,
  min = 0,
  max = 100000000,
): number {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < min ||
    value > max
  )
    throw new AppError(400, "INVALID_INPUT", `Please check ${field}.`, {
      [field]: `Use a whole number between ${min} and ${max}.`,
    });
  return value;
}
export function uuid(value: unknown, field = "reference"): string {
  const id = text(value, field, 36, 36);
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      id,
    )
  )
    throw new AppError(400, "INVALID_INPUT", `Please check ${field}.`);
  return id.toLowerCase();
}
export function email(value: unknown): string {
  const address = text(value, "email", 3, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address))
    throw new AppError(
      400,
      "INVALID_INPUT",
      "Please enter a valid email address.",
      { email: "Enter a valid email address." },
    );
  return address;
}
export function parseRequest(value: unknown): CreateRequestInput {
  const input = object(value);
  if (
    !Array.isArray(input.items) ||
    input.items.length < 1 ||
    input.items.length > 20
  )
    throw new AppError(
      400,
      "INVALID_BAG",
      "Choose between 1 and 20 different variants.",
    );
  const items = input.items
    .map((raw) => {
      const item = object(raw);
      return {
        variantId: uuid(item.variantId, "variantId"),
        quantity: integer(item.quantity, "quantity", 1, 9),
        expectedUnitPriceMinor: integer(
          item.expectedUnitPriceMinor,
          "expectedUnitPriceMinor",
          1,
          10000000,
        ),
      };
    })
    .sort((a, b) => a.variantId.localeCompare(b.variantId));
  if (new Set(items.map((item) => item.variantId)).size !== items.length)
    throw new AppError(
      400,
      "INVALID_BAG",
      "Combine duplicate variants before submitting your bag.",
    );
  const source = object(input.customer);
  const name = text(source.name, "name", 2, 100);
  const emirate = text(source.emirate, "emirate", 3, 30);
  if (!EMIRATES.includes(emirate as (typeof EMIRATES)[number]))
    throw new AppError(
      400,
      "INVALID_INPUT",
      "Choose a valid delivery emirate.",
    );
  if (emirate !== "Dubai")
    throw new AppError(
      422,
      "OUTSIDE_DELIVERY_AREA",
      "Our first release serves Dubai. Please contact NOOL before requesting delivery elsewhere.",
    );
  const customer: CreateRequestInput["customer"] = {
    name,
    emirate: emirate as (typeof EMIRATES)[number],
  };
  if (source.email) customer.email = email(source.email);
  if (source.phone) {
    const phone = text(source.phone, "phone", 8, 25).replace(/[\s()-]/g, "");
    if (!/^\+?[1-9]\d{7,14}$/.test(phone))
      throw new AppError(
        400,
        "INVALID_INPUT",
        "Enter your phone number with its country code.",
        { phone: "Include the country code." },
      );
    customer.phone = phone;
  }
  if (!customer.phone && !customer.email)
    throw new AppError(
      400,
      "INVALID_INPUT",
      "Provide a phone number or email so we can follow up on your request.",
    );
  return {
    items,
    customer,
    note: input.note ? text(input.note, "note", 0, 1000) : "",
    expectedSubtotalMinor: integer(
      input.expectedSubtotalMinor,
      "expectedSubtotalMinor",
      1,
      100000000,
    ),
    idempotencyKey: uuid(input.idempotencyKey, "idempotencyKey"),
  };
}
export function authoritativeSubtotal(
  items: { variantId: string; quantity: number }[],
  variants: Variant[],
): number {
  let subtotal = 0;
  for (const item of items) {
    integer(item.quantity, "quantity", 1, 9);
    const variant = variants.find((row) => row.id === item.variantId);
    if (!variant)
      throw new AppError(
        409,
        "VARIANT_UNAVAILABLE",
        "One of these variants is no longer available.",
      );
    if (
      variant.fulfilmentMode === "dubai_stock" &&
      item.quantity > variant.availableQuantity
    )
      throw new AppError(
        409,
        "INSUFFICIENT_STOCK",
        "The requested quantity is no longer available.",
      );
    subtotal += integer(variant.priceMinor, "priceMinor", 1) * item.quantity;
  }
  return integer(subtotal, "subtotal", 1);
}
export function allowedTransition(
  from: RequestStatus,
  to: RequestStatus,
): boolean {
  const transitions: Record<RequestStatus, RequestStatus[]> = {
    requested: ["cancelled", "expired"],
    quoted: ["cancelled", "expired"],
    confirmed: ["packed", "cancelled"],
    packed: ["dispatched", "cancelled"],
    dispatched: ["delivered"],
    delivered: [],
    cancelled: [],
    expired: [],
  };
  return transitions[from].includes(to);
}
export function whatsappLink(
  number: string,
  reference: string,
  items: RequestLine[],
  subtotalMinor: number,
): string | null {
  if (!/^[1-9]\d{7,14}$/.test(number)) return null;
  const lines = items.map(
    (item) =>
      `${item.productName} · ${item.size}${item.color ? ` · ${item.color}` : ""} × ${item.quantity}`,
  );
  const summary = `Hello NOOL, please help with request ${reference}.\n${lines.join("\n")}\nItems: AED ${(subtotalMinor / 100).toFixed(2)}.\nPlease confirm availability, delivery charges and timing. This request is not a confirmed order.`;
  return `https://wa.me/${number}?text=${encodeURIComponent(summary)}`;
}

import { AppError } from "./errors";

export const CUSTOMER_ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PAID",
  "PROCESSING",
  "SUPPLIER_ORDER_PENDING",
  "SUPPLIER_ORDER_FAILED",
  "FULFILLED",
  "SHIPPED",
  "IN_TRANSIT",
  "DELIVERED",
  "CANCELLED",
  "REFUND_PENDING",
  "REFUNDED",
] as const;

export type CustomerOrderStatus = (typeof CUSTOMER_ORDER_STATUSES)[number];

export const SUPPLIER_ORDER_STATUSES = [
  "AWAITING_APPROVAL",
  "APPROVED",
  "SUBMITTING",
  "SUBMITTED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "FAILED",
  "CANCELLED",
] as const;

export type SupplierOrderStatus = (typeof SUPPLIER_ORDER_STATUSES)[number];

export const CUSTOMER_ORDER_TRANSITIONS: Record<
  CustomerOrderStatus,
  readonly CustomerOrderStatus[]
> = {
  PENDING_PAYMENT: ["PAID", "CANCELLED"],
  PAID: ["PROCESSING", "SUPPLIER_ORDER_PENDING", "REFUND_PENDING", "CANCELLED"],
  PROCESSING: ["SUPPLIER_ORDER_PENDING", "FULFILLED", "REFUND_PENDING", "CANCELLED"],
  SUPPLIER_ORDER_PENDING: [
    "SUPPLIER_ORDER_FAILED",
    "FULFILLED",
    "REFUND_PENDING",
    "CANCELLED",
  ],
  SUPPLIER_ORDER_FAILED: ["SUPPLIER_ORDER_PENDING", "REFUND_PENDING", "CANCELLED"],
  FULFILLED: ["SHIPPED", "REFUND_PENDING"],
  SHIPPED: ["IN_TRANSIT", "DELIVERED", "REFUND_PENDING"],
  IN_TRANSIT: ["DELIVERED", "REFUND_PENDING"],
  DELIVERED: ["REFUND_PENDING"],
  REFUND_PENDING: ["REFUNDED", "PROCESSING"],
  CANCELLED: [],
  REFUNDED: [],
};

export const SUPPLIER_ORDER_TRANSITIONS: Record<
  SupplierOrderStatus,
  readonly SupplierOrderStatus[]
> = {
  AWAITING_APPROVAL: ["APPROVED", "CANCELLED"],
  APPROVED: ["SUBMITTING", "CANCELLED"],
  SUBMITTING: ["SUBMITTED", "FAILED"],
  SUBMITTED: ["PROCESSING", "SHIPPED", "FAILED", "CANCELLED"],
  PROCESSING: ["SHIPPED", "FAILED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  FAILED: ["APPROVED", "SUBMITTING", "CANCELLED"],
  CANCELLED: [],
};

export function canTransitionCustomerOrder(
  from: CustomerOrderStatus,
  to: CustomerOrderStatus
): boolean {
  return CUSTOMER_ORDER_TRANSITIONS[from].includes(to);
}

export function assertCustomerOrderTransition(
  from: CustomerOrderStatus,
  to: CustomerOrderStatus
): void {
  if (!canTransitionCustomerOrder(from, to)) {
    throw new AppError(
      "INVALID_ORDER_TRANSITION",
      `Cannot transition customer order from ${from} to ${to}.`,
      409
    );
  }
}

export function canTransitionSupplierOrder(
  from: SupplierOrderStatus,
  to: SupplierOrderStatus
): boolean {
  return SUPPLIER_ORDER_TRANSITIONS[from].includes(to);
}

export function assertSupplierOrderTransition(
  from: SupplierOrderStatus,
  to: SupplierOrderStatus
): void {
  if (!canTransitionSupplierOrder(from, to)) {
    throw new AppError(
      "INVALID_SUPPLIER_ORDER_TRANSITION",
      `Cannot transition supplier order from ${from} to ${to}.`,
      409
    );
  }
}

export const ORDER_STATUS_LABELS: Record<CustomerOrderStatus, string> = {
  PENDING_PAYMENT: "Pending Payment",
  PAID: "Paid",
  PROCESSING: "Preparing",
  SUPPLIER_ORDER_PENDING: "Awaiting Dispatch",
  SUPPLIER_ORDER_FAILED: "Dispatch Hold",
  FULFILLED: "Fulfilled",
  SHIPPED: "Shipped",
  IN_TRANSIT: "In Transit",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  REFUND_PENDING: "Refund Pending",
  REFUNDED: "Refunded",
};

/**
 * Customer-safe labels hide internal supplier workflow details from shoppers.
 */
export const CUSTOMER_FACING_STATUS_LABELS: Record<CustomerOrderStatus, string> = {
  PENDING_PAYMENT: "Awaiting Payment",
  PAID: "Order Confirmed",
  PROCESSING: "Atelier Preparing",
  SUPPLIER_ORDER_PENDING: "Preparing for Dispatch",
  SUPPLIER_ORDER_FAILED: "Preparing for Dispatch",
  FULFILLED: "Packaged & Ready",
  SHIPPED: "Shipped",
  IN_TRANSIT: "In Transit",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  REFUND_PENDING: "Refund in Progress",
  REFUNDED: "Refunded",
};

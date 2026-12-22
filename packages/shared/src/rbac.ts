export const ROLE_CODES = [
  "SUPER_ADMIN",
  "OPERATIONS_MANAGER",
  "CATALOG_MANAGER",
  "SUPPORT_AGENT",
  "CUSTOMER",
] as const;

export type RoleCode = (typeof ROLE_CODES)[number];

export const PERMISSIONS = [
  "dashboard:view",
  "products:read",
  "products:write",
  "categories:write",
  "inventory:read",
  "inventory:write",
  "orders:read",
  "orders:manage",
  "suppliers:read",
  "suppliers:manage",
  "supplier_orders:read",
  "supplier_orders:approve",
  "pricing:manage",
  "payments:read",
  "payments:refund",
  "customers:read",
  "discounts:manage",
  "analytics:read",
  "jobs:read",
  "jobs:retry",
  "settings:manage",
  "integrations:manage",
  "users:manage",
  "audit:read",
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSION_MATRIX: Record<RoleCode, readonly PermissionKey[]> = {
  SUPER_ADMIN: PERMISSIONS,
  OPERATIONS_MANAGER: [
    "dashboard:view",
    "products:read",
    "inventory:read",
    "inventory:write",
    "orders:read",
    "orders:manage",
    "suppliers:read",
    "suppliers:manage",
    "supplier_orders:read",
    "supplier_orders:approve",
    "pricing:manage",
    "payments:read",
    "customers:read",
    "analytics:read",
    "jobs:read",
    "jobs:retry",
    "audit:read",
  ],
  CATALOG_MANAGER: [
    "dashboard:view",
    "products:read",
    "products:write",
    "categories:write",
    "inventory:read",
    "inventory:write",
    "suppliers:read",
    "pricing:manage",
    "discounts:manage",
    "jobs:read",
  ],
  SUPPORT_AGENT: [
    "dashboard:view",
    "products:read",
    "orders:read",
    "customers:read",
    "payments:read",
    "supplier_orders:read",
  ],
  CUSTOMER: [],
};

export function hasPermission(
  roleCodes: readonly string[],
  required: PermissionKey
): boolean {
  for (const code of roleCodes) {
    const perms = ROLE_PERMISSION_MATRIX[code as RoleCode];
    if (perms?.includes(required)) {
      return true;
    }
  }
  return false;
}

export function isAdminRole(roleCodes: readonly string[]): boolean {
  return roleCodes.some((c) => c !== "CUSTOMER" && c in ROLE_PERMISSION_MATRIX);
}

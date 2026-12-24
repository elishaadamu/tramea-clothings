export * from "./brand";
export * from "./money";
export * from "./tax";
export * from "./order-state";
export * from "./rbac";
export * from "./errors";
export * from "./logger";

export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function generateReference(prefix: string, numericSeq?: number): string {
  if (typeof numericSeq === "number") {
    return `${prefix}-${numericSeq}`;
  }
  const ts = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = Math.random().toString(36).toUpperCase().slice(2, 6);
  return `${prefix}-${ts}${rand}`;
}

export function maskSecret(value: string | null | undefined): string {
  if (!value) return "";
  if (value.length <= 4) return "••••";
  return `••••••••${value.slice(-4)}`;
}
